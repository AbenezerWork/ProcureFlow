package identity

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	domainidentity "github.com/AbenezerWork/ProcureFlow/internal/domain/identity"
	"github.com/google/uuid"
)

var (
	ErrEmailAlreadyExists = errors.New("email already exists")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrUserNotFound       = errors.New("user not found")
	ErrUserInactive       = errors.New("user is inactive")
	ErrInvalidToken       = errors.New("invalid token")
)

type CreateUserParams struct {
	Email        string
	PasswordHash string
	FullName     string
}

type UserRepository interface {
	CreateUser(ctx context.Context, params CreateUserParams) (domainidentity.User, error)
	GetUserByEmail(ctx context.Context, email string) (domainidentity.User, error)
	GetUserByID(ctx context.Context, id uuid.UUID) (domainidentity.User, error)
	UpdateUserLastLogin(ctx context.Context, id uuid.UUID) error
	CreateAuthSession(ctx context.Context, userID uuid.UUID, refreshTokenHash string, expiresAt time.Time) (domainidentity.AuthSession, error)
	GetAuthSessionByID(ctx context.Context, id uuid.UUID) (domainidentity.AuthSession, error)
	GetAuthSessionByRefreshTokenHash(ctx context.Context, hash string) (domainidentity.AuthSession, error)
	RotateAuthSessionRefreshToken(ctx context.Context, id uuid.UUID, refreshTokenHash string, expiresAt time.Time) (domainidentity.AuthSession, error)
	RevokeAuthSession(ctx context.Context, id uuid.UUID) error
}

type PasswordHasher interface {
	Hash(password string) (string, error)
	Compare(hash, password string) error
}

type TokenManager interface {
	Issue(claims domainidentity.Claims) (domainidentity.Token, error)
	Verify(token string) (domainidentity.Claims, error)
	NewRefreshToken() (token string, hash string, expiresAt time.Time, err error)
	HashRefreshToken(token string) string
}

type RegisterInput struct {
	Email    string
	Password string
	FullName string
}

type LoginInput struct {
	Email    string
	Password string
}

type RefreshInput struct {
	RefreshToken string
}

type Service struct {
	repo     UserRepository
	password PasswordHasher
	tokens   TokenManager
}

func NewService(repo UserRepository, password PasswordHasher, tokens TokenManager) Service {
	return Service{
		repo:     repo,
		password: password,
		tokens:   tokens,
	}
}

func (s Service) Register(ctx context.Context, input RegisterInput) (domainidentity.Session, error) {
	email := strings.TrimSpace(strings.ToLower(input.Email))
	fullName := strings.TrimSpace(input.FullName)
	password := strings.TrimSpace(input.Password)
	if email == "" || fullName == "" || password == "" {
		return domainidentity.Session{}, ErrInvalidCredentials
	}

	passwordHash, err := s.password.Hash(password)
	if err != nil {
		return domainidentity.Session{}, fmt.Errorf("hash password: %w", err)
	}

	user, err := s.repo.CreateUser(ctx, CreateUserParams{
		Email:        email,
		PasswordHash: passwordHash,
		FullName:     fullName,
	})
	if err != nil {
		if errors.Is(err, ErrEmailAlreadyExists) {
			return domainidentity.Session{}, err
		}

		return domainidentity.Session{}, fmt.Errorf("create user: %w", err)
	}

	session, err := s.createSession(ctx, user.ID)
	if err != nil {
		return domainidentity.Session{}, err
	}

	return domainidentity.Session{User: user, Token: session}, nil
}

func (s Service) Login(ctx context.Context, input LoginInput) (domainidentity.Session, error) {
	email := strings.TrimSpace(strings.ToLower(input.Email))
	password := strings.TrimSpace(input.Password)
	if email == "" || password == "" {
		return domainidentity.Session{}, ErrInvalidCredentials
	}

	user, err := s.repo.GetUserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, ErrUserNotFound) {
			return domainidentity.Session{}, ErrInvalidCredentials
		}

		return domainidentity.Session{}, fmt.Errorf("load user by email: %w", err)
	}

	if !user.IsActive {
		return domainidentity.Session{}, ErrUserInactive
	}

	if err := s.password.Compare(user.PasswordHash, password); err != nil {
		return domainidentity.Session{}, ErrInvalidCredentials
	}

	if err := s.repo.UpdateUserLastLogin(ctx, user.ID); err != nil {
		return domainidentity.Session{}, fmt.Errorf("update user last login: %w", err)
	}

	user, err = s.repo.GetUserByID(ctx, user.ID)
	if err != nil {
		if errors.Is(err, ErrUserNotFound) {
			return domainidentity.Session{}, ErrInvalidCredentials
		}

		return domainidentity.Session{}, fmt.Errorf("reload user after login: %w", err)
	}

	session, err := s.createSession(ctx, user.ID)
	if err != nil {
		return domainidentity.Session{}, err
	}

	return domainidentity.Session{User: user, Token: session}, nil
}

func (s Service) Refresh(ctx context.Context, input RefreshInput) (domainidentity.Session, error) {
	rawRefreshToken := strings.TrimSpace(input.RefreshToken)
	if rawRefreshToken == "" {
		return domainidentity.Session{}, ErrInvalidToken
	}

	authSession, err := s.repo.GetAuthSessionByRefreshTokenHash(ctx, s.tokens.HashRefreshToken(rawRefreshToken))
	if err != nil {
		if errors.Is(err, ErrInvalidToken) {
			return domainidentity.Session{}, err
		}

		return domainidentity.Session{}, fmt.Errorf("load auth session: %w", err)
	}
	if !authSession.Active(time.Now().UTC()) {
		return domainidentity.Session{}, ErrInvalidToken
	}

	user, err := s.CurrentUser(ctx, authSession.UserID)
	if err != nil {
		return domainidentity.Session{}, err
	}

	refreshToken, refreshHash, refreshExpiresAt, err := s.tokens.NewRefreshToken()
	if err != nil {
		return domainidentity.Session{}, err
	}

	authSession, err = s.repo.RotateAuthSessionRefreshToken(ctx, authSession.ID, refreshHash, refreshExpiresAt)
	if err != nil {
		return domainidentity.Session{}, fmt.Errorf("rotate refresh token: %w", err)
	}

	token, err := s.tokens.Issue(domainidentity.Claims{UserID: user.ID, SessionID: authSession.ID})
	if err != nil {
		return domainidentity.Session{}, fmt.Errorf("issue token: %w", err)
	}
	token.RefreshToken = refreshToken
	token.RefreshExpiresAt = authSession.ExpiresAt

	return domainidentity.Session{User: user, Token: token}, nil
}

func (s Service) Logout(ctx context.Context, sessionID uuid.UUID) error {
	if sessionID == uuid.Nil {
		return ErrInvalidToken
	}

	if err := s.repo.RevokeAuthSession(ctx, sessionID); err != nil {
		return fmt.Errorf("revoke auth session: %w", err)
	}

	return nil
}

func (s Service) CurrentUser(ctx context.Context, userID uuid.UUID) (domainidentity.User, error) {
	user, err := s.repo.GetUserByID(ctx, userID)
	if err != nil {
		if errors.Is(err, ErrUserNotFound) {
			return domainidentity.User{}, err
		}

		return domainidentity.User{}, fmt.Errorf("load current user: %w", err)
	}

	if !user.IsActive {
		return domainidentity.User{}, ErrUserInactive
	}

	return user, nil
}

func (s Service) VerifyToken(token string) (domainidentity.Claims, error) {
	claims, err := s.tokens.Verify(token)
	if err != nil {
		return domainidentity.Claims{}, ErrInvalidToken
	}
	if claims.SessionID == uuid.Nil {
		return domainidentity.Claims{}, ErrInvalidToken
	}

	authSession, err := s.repo.GetAuthSessionByID(context.Background(), claims.SessionID)
	if err != nil || !authSession.Active(time.Now().UTC()) || authSession.UserID != claims.UserID {
		return domainidentity.Claims{}, ErrInvalidToken
	}

	user, err := s.repo.GetUserByID(context.Background(), claims.UserID)
	if err != nil || !user.IsActive {
		return domainidentity.Claims{}, ErrInvalidToken
	}

	return claims, nil
}

func (s Service) createSession(ctx context.Context, userID uuid.UUID) (domainidentity.Token, error) {
	refreshToken, refreshHash, refreshExpiresAt, err := s.tokens.NewRefreshToken()
	if err != nil {
		return domainidentity.Token{}, err
	}

	authSession, err := s.repo.CreateAuthSession(ctx, userID, refreshHash, refreshExpiresAt)
	if err != nil {
		return domainidentity.Token{}, fmt.Errorf("create auth session: %w", err)
	}

	token, err := s.tokens.Issue(domainidentity.Claims{UserID: userID, SessionID: authSession.ID})
	if err != nil {
		return domainidentity.Token{}, fmt.Errorf("issue token: %w", err)
	}
	token.RefreshToken = refreshToken
	token.RefreshExpiresAt = authSession.ExpiresAt

	return token, nil
}

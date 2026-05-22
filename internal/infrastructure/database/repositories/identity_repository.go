package repositories

import (
	"context"
	"database/sql"
	"errors"
	"time"

	applicationidentity "github.com/AbenezerWork/ProcureFlow/internal/application/identity"
	domainidentity "github.com/AbenezerWork/ProcureFlow/internal/domain/identity"
	"github.com/AbenezerWork/ProcureFlow/internal/infrastructure/database"
	"github.com/AbenezerWork/ProcureFlow/internal/infrastructure/database/sqlc"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type IdentityRepository struct {
	store *database.Store
}

func NewIdentityRepository(store *database.Store) *IdentityRepository {
	return &IdentityRepository{store: store}
}

func (r *IdentityRepository) CreateUser(ctx context.Context, params applicationidentity.CreateUserParams) (domainidentity.User, error) {
	user, err := r.store.CreateUser(ctx, sqlc.CreateUserParams{
		Email:        params.Email,
		PasswordHash: params.PasswordHash,
		FullName:     params.FullName,
	})
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return domainidentity.User{}, applicationidentity.ErrEmailAlreadyExists
		}

		return domainidentity.User{}, err
	}

	return mapUser(user), nil
}

func (r *IdentityRepository) GetUserByEmail(ctx context.Context, email string) (domainidentity.User, error) {
	user, err := r.store.GetUserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domainidentity.User{}, applicationidentity.ErrUserNotFound
		}

		return domainidentity.User{}, err
	}

	return mapUser(user), nil
}

func (r *IdentityRepository) GetUserByID(ctx context.Context, id uuid.UUID) (domainidentity.User, error) {
	user, err := r.store.GetUserByID(ctx, id)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domainidentity.User{}, applicationidentity.ErrUserNotFound
		}

		return domainidentity.User{}, err
	}

	return mapUser(user), nil
}

func (r *IdentityRepository) UpdateUserLastLogin(ctx context.Context, id uuid.UUID) error {
	return r.store.UpdateUserLastLogin(ctx, id)
}

func (r *IdentityRepository) CreateAuthSession(ctx context.Context, userID uuid.UUID, refreshTokenHash string, expiresAt time.Time) (domainidentity.AuthSession, error) {
	row := r.store.Pool().QueryRow(ctx, `
INSERT INTO auth_sessions (user_id, refresh_token_hash, expires_at)
VALUES ($1, $2, $3)
RETURNING id, user_id, refresh_token_hash, expires_at, revoked_at, created_at, updated_at
`, userID, refreshTokenHash, expiresAt)

	return scanAuthSession(row)
}

func (r *IdentityRepository) GetAuthSessionByID(ctx context.Context, id uuid.UUID) (domainidentity.AuthSession, error) {
	row := r.store.Pool().QueryRow(ctx, `
SELECT id, user_id, refresh_token_hash, expires_at, revoked_at, created_at, updated_at
FROM auth_sessions
WHERE id = $1
`, id)

	return scanAuthSession(row)
}

func (r *IdentityRepository) GetAuthSessionByRefreshTokenHash(ctx context.Context, hash string) (domainidentity.AuthSession, error) {
	row := r.store.Pool().QueryRow(ctx, `
SELECT id, user_id, refresh_token_hash, expires_at, revoked_at, created_at, updated_at
FROM auth_sessions
WHERE refresh_token_hash = $1
`, hash)

	return scanAuthSession(row)
}

func (r *IdentityRepository) RotateAuthSessionRefreshToken(ctx context.Context, id uuid.UUID, refreshTokenHash string, expiresAt time.Time) (domainidentity.AuthSession, error) {
	row := r.store.Pool().QueryRow(ctx, `
UPDATE auth_sessions
SET refresh_token_hash = $2,
    expires_at = $3,
    updated_at = now()
WHERE id = $1
  AND revoked_at IS NULL
RETURNING id, user_id, refresh_token_hash, expires_at, revoked_at, created_at, updated_at
`, id, refreshTokenHash, expiresAt)

	return scanAuthSession(row)
}

func (r *IdentityRepository) RevokeAuthSession(ctx context.Context, id uuid.UUID) error {
	_, err := r.store.Pool().Exec(ctx, `
UPDATE auth_sessions
SET revoked_at = COALESCE(revoked_at, now()),
    updated_at = now()
WHERE id = $1
`, id)
	return err
}

func mapUser(user sqlc.User) domainidentity.User {
	return domainidentity.User{
		ID:           user.ID,
		Email:        user.Email,
		PasswordHash: user.PasswordHash,
		FullName:     user.FullName,
		IsActive:     user.IsActive,
		LastLoginAt:  optionalTime(user.LastLoginAt),
		CreatedAt:    requiredTime(user.CreatedAt),
		UpdatedAt:    requiredTime(user.UpdatedAt),
	}
}

type rowScanner interface {
	Scan(dest ...any) error
}

func scanAuthSession(row rowScanner) (domainidentity.AuthSession, error) {
	var session domainidentity.AuthSession
	var revokedAt sql.NullTime
	if err := row.Scan(
		&session.ID,
		&session.UserID,
		&session.RefreshTokenHash,
		&session.ExpiresAt,
		&revokedAt,
		&session.CreatedAt,
		&session.UpdatedAt,
	); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domainidentity.AuthSession{}, applicationidentity.ErrInvalidToken
		}

		return domainidentity.AuthSession{}, err
	}
	if revokedAt.Valid {
		session.RevokedAt = &revokedAt.Time
	}

	return session, nil
}

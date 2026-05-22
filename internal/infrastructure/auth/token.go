package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"time"

	domainidentity "github.com/AbenezerWork/ProcureFlow/internal/domain/identity"
	"github.com/AbenezerWork/ProcureFlow/internal/infrastructure/config"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

type TokenManager struct {
	issuer     string
	secret     []byte
	accessTTL  time.Duration
	refreshTTL time.Duration
}

type tokenClaims struct {
	SessionID string `json:"sid"`
	jwt.RegisteredClaims
}

func NewTokenManager(cfg config.AuthConfig) TokenManager {
	return TokenManager{
		issuer:     cfg.JWTIssuer,
		secret:     []byte(cfg.JWTSecret),
		accessTTL:  cfg.AccessTokenTTL,
		refreshTTL: cfg.RefreshTokenTTL,
	}
}

func (m TokenManager) Issue(claims domainidentity.Claims) (domainidentity.Token, error) {
	if claims.UserID == uuid.Nil {
		return domainidentity.Token{}, errors.New("issue token: missing user ID")
	}
	if claims.SessionID == uuid.Nil {
		return domainidentity.Token{}, errors.New("issue token: missing session ID")
	}

	now := time.Now().UTC()
	expiresAt := now.Add(m.accessTTL)
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, tokenClaims{
		SessionID: claims.SessionID.String(),
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   claims.UserID.String(),
			Issuer:    m.issuer,
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(expiresAt),
		},
	})

	signed, err := token.SignedString(m.secret)
	if err != nil {
		return domainidentity.Token{}, fmt.Errorf("sign token: %w", err)
	}

	return domainidentity.Token{
		AccessToken: signed,
		ExpiresAt:   expiresAt,
	}, nil
}

func (m TokenManager) NewRefreshToken() (string, string, time.Time, error) {
	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", "", time.Time{}, fmt.Errorf("generate refresh token: %w", err)
	}

	token := base64.RawURLEncoding.EncodeToString(raw)
	return token, HashRefreshToken(token), time.Now().UTC().Add(m.refreshTTL), nil
}

func (TokenManager) HashRefreshToken(token string) string {
	return HashRefreshToken(token)
}

func HashRefreshToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}

func (m TokenManager) Verify(token string) (domainidentity.Claims, error) {
	parsed, err := jwt.ParseWithClaims(token, &tokenClaims{}, func(received *jwt.Token) (any, error) {
		if received.Method != jwt.SigningMethodHS256 {
			return nil, fmt.Errorf("unexpected signing method: %s", received.Method.Alg())
		}

		return m.secret, nil
	}, jwt.WithIssuer(m.issuer))
	if err != nil {
		return domainidentity.Claims{}, err
	}

	claims, ok := parsed.Claims.(*tokenClaims)
	if !ok || !parsed.Valid {
		return domainidentity.Claims{}, errors.New("invalid token claims")
	}

	userID, err := uuid.Parse(claims.Subject)
	if err != nil {
		return domainidentity.Claims{}, fmt.Errorf("parse token subject: %w", err)
	}

	expiresAt := time.Time{}
	if claims.ExpiresAt != nil {
		expiresAt = claims.ExpiresAt.Time.UTC()
	}

	sessionID, err := uuid.Parse(claims.SessionID)
	if err != nil {
		return domainidentity.Claims{}, fmt.Errorf("parse token session: %w", err)
	}

	return domainidentity.Claims{
		UserID:    userID,
		SessionID: sessionID,
		ExpiresAt: expiresAt,
	}, nil
}

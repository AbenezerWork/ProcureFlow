package middleware

import (
	"context"
	"net/http"
	"strings"

	domainidentity "github.com/AbenezerWork/ProcureFlow/internal/domain/identity"
	"github.com/google/uuid"
)

type authContextKey struct{}

type TokenVerifier interface {
	VerifyToken(token string) (domainidentity.Claims, error)
}

func RequireAuthentication(tokens TokenVerifier) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			token := bearerToken(r.Header.Get("Authorization"))
			if token == "" {
				http.Error(w, "missing bearer token", http.StatusUnauthorized)
				return
			}

			claims, err := tokens.VerifyToken(token)
			if err != nil {
				http.Error(w, "invalid bearer token", http.StatusUnauthorized)
				return
			}

			ctx := context.WithValue(r.Context(), authContextKey{}, claims)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func AuthenticatedUserID(ctx context.Context) (uuid.UUID, bool) {
	claims, ok := AuthenticatedClaims(ctx)
	return claims.UserID, ok
}

func AuthenticatedSessionID(ctx context.Context) (uuid.UUID, bool) {
	claims, ok := AuthenticatedClaims(ctx)
	return claims.SessionID, ok
}

func AuthenticatedClaims(ctx context.Context) (domainidentity.Claims, bool) {
	claims, ok := ctx.Value(authContextKey{}).(domainidentity.Claims)
	return claims, ok
}

func bearerToken(header string) string {
	value := strings.TrimSpace(header)
	if value == "" {
		return ""
	}

	const prefix = "Bearer "
	if !strings.HasPrefix(value, prefix) {
		return ""
	}

	return strings.TrimSpace(strings.TrimPrefix(value, prefix))
}

package demo

import (
	"context"
	_ "embed"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

const DemoPassword = "DemoPass123!"

// seedSQL holds deterministic, idempotent demo data for two tenants. Every row
// uses a fixed UUID, and the password hash in it matches DemoPassword.
//
//go:embed seed.sql
var seedSQL string

// Fixed tenant IDs created by the seed.
const (
	OrganizationID       = "10000000-0000-4000-8000-000000000001"
	SecondOrganizationID = "10000000-0000-4000-8000-000000000002"
)

type Result struct {
	OrganizationID string
	UserCount      int
}

func Seed(ctx context.Context, pool *pgxpool.Pool) (Result, error) {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return Result{}, fmt.Errorf("begin demo seed transaction: %w", err)
	}

	committed := false
	defer func() {
		if !committed {
			_ = tx.Rollback(ctx)
		}
	}()

	if _, err := tx.Exec(ctx, seedSQL); err != nil {
		return Result{}, fmt.Errorf("seed demo data: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return Result{}, fmt.Errorf("commit demo seed transaction: %w", err)
	}

	committed = true
	return Result{
		OrganizationID: OrganizationID,
		UserCount:      18,
	}, nil
}

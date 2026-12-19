package bal

import (
	"net/http"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

type SyncCustomer struct {
	UUID           string  `json:"id"`
	Name           string  `json:"name"`
	Phone          string  `json:"phone"`
	CurrentBalance float64 `json:"current_balance"`
}

func BulkSyncCustomers(c *gin.Context) {
	var req struct {
		Customers []SyncCustomer `json:"customers"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(400, gin.H{"success": false, "message": "Invalid format"})
		return
	}

	tx, _ := dal.DB.Begin(c.Request.Context())
	defer tx.Rollback(c.Request.Context())

	for _, cust := range req.Customers {
		query := `
			INSERT INTO customers (uuid, name, phone, current_balance, is_active)
			VALUES ($1, $2, $3, $4, true)
			ON CONFLICT (uuid) DO UPDATE SET
				name = EXCLUDED.name,
				phone = EXCLUDED.phone,
				current_balance = EXCLUDED.current_balance`

		tx.Exec(c.Request.Context(), query, cust.UUID, cust.Name, cust.Phone, cust.CurrentBalance)
	}

	tx.Commit(c.Request.Context())
	c.JSON(200, gin.H{"success": true, "message": "Customers synced"})
}

type SyncSupplier struct {
	UUID           string  `json:"id"`
	Name           string  `json:"name"`
	Phone          string  `json:"phone"`
	Address        string  `json:"address"`
	CurrentBalance float64 `json:"current_balance"`
}

func BulkSyncSuppliers(c *gin.Context) {
	var req struct {
		Suppliers []SyncSupplier `json:"suppliers"`
	}

	// 1. Bind JSON input
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid data format"})
		return
	}

	ctx := c.Request.Context()

	// 2. Start Database Transaction
	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Database transaction failed"})
		return
	}
	defer tx.Rollback(ctx)

	// 3. Loop and Upsert each supplier
	for _, sup := range req.Suppliers {
		query := `
			INSERT INTO suppliers (uuid, name, phone, address, current_balance, is_active)
			VALUES ($1, $2, $3, $4, $5, true)
			ON CONFLICT (uuid) DO UPDATE SET
				name = EXCLUDED.name,
				phone = EXCLUDED.phone,
				address = EXCLUDED.address,
				current_balance = EXCLUDED.current_balance,
				updated_at = NOW()`

		_, err := tx.Exec(ctx, query,
			sup.UUID,
			sup.Name,
			sup.Phone,
			sup.Address,
			sup.CurrentBalance,
		)

		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to sync supplier: " + sup.Name})
			return
		}
	}

	// 4. Commit Transaction
	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to commit suppliers to database"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Successfully synced all suppliers",
	})
}

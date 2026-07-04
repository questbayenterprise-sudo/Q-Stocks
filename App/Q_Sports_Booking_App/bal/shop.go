package bal

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

// ShopSearchRequest defines the structure for the incoming JSON body
type ShopSearchRequest struct {
	UserID   string `json:"user_id"`
	UserType string `json:"user_type"`
	Search   string `json:"search"`
}

// Shop_overall_list handles fetching shops based on roles (Admin vs Manager)
func Shop_overall_list(c *gin.Context) {
	var req ShopSearchRequest
	ctx := c.Request.Context()

	// 1. Bind JSON and handle error (Fixes "unused err")
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid request body"})
		return
	}

	var query string
	var args []interface{}
	searchTerm := "%" + strings.TrimSpace(req.Search) + "%"

	// 2. Construct Query based on User Role
	if strings.ToLower(req.UserType) == "admin" {
		// Admins see all shops (Active & Inactive) to allow management
		query = `
			SELECT id, name, location, COALESCE(description, ''), COALESCE(image_url, ''), is_active 
			FROM shops 
			WHERE (name ILIKE $1 OR location ILIKE $1)
			ORDER BY id DESC`
		args = append(args, searchTerm)
	} else {
		// Managers/Staff only see shops they are mapped to and that are active
		query = `
			SELECT s.id, s.name, s.location, COALESCE(s.description, ''), COALESCE(s.image_url, ''), s.is_active
			FROM shops s
			INNER JOIN shop_user_mapping m ON m.shop_id = s.id
			WHERE m.user_id = $1 AND m.is_active = true 
			AND (s.name ILIKE $2 OR s.location ILIKE $2)
			ORDER BY s.id DESC`
		args = append(args, req.UserID, searchTerm)
	}

	// 3. Execute Query and handle error
	rows, err := dal.DB.Query(ctx, query, args...)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Database query failed"})
		return
	}
	defer rows.Close()

	// 4. Initialize as empty slice so JSON returns [] instead of null
	shops := []gin.H{} 

	for rows.Next() {
		var id int
		var name, loc, desc, img string
		var active bool
		
		// Scan all columns including the is_active boolean
		err := rows.Scan(&id, &name, &loc, &desc, &img, &active)
		if err != nil {
			// Log specific row error but continue processing others
			continue 
		}

		shops = append(shops, gin.H{
			"id":          id,
			"name":        name,
			"location":    loc,
			"description": desc,
			"image_url":   img,
			"is_active":   active,
		})
	}

	// 5. Final Response
	c.JSON(http.StatusOK, gin.H{
		"success": true, 
		"rows":    shops,
	})
}

func SaveShop(c *gin.Context) {
	ctx := c.Request.Context()

	// 1. Parse Form Fields
	idStr := c.PostForm("id")
	name := c.PostForm("name")
	location := c.PostForm("location")
	description := c.PostForm("description")
	userId := c.PostForm("userid")
	isActive := c.PostForm("is_active") == "true"

	file, fileErr := c.FormFile("image")

	// 2. Start Transaction
	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Transaction error"})
		return
	}
	defer tx.Rollback(ctx)

	var lastID int
	isNew := idStr == "" || idStr == "0"

	if isNew {
		// INSERT Logic
		query := `INSERT INTO shops (name, location, description, created_by, is_active) 
				  VALUES ($1, $2, $3, $4, $5) RETURNING id`
		err = tx.QueryRow(ctx, query, name, location, description, userId, isActive).Scan(&lastID)
		
		if err == nil {
			// Only create mapping if the insert was successful
			_, err = tx.Exec(ctx, `INSERT INTO shop_user_mapping (user_id, shop_id, is_active) VALUES ($1, $2, true)`, userId, lastID)
		}
	} else {
		// UPDATE Logic
		lastID, _ = strconv.Atoi(idStr)
		query := `UPDATE shops SET name=$1, location=$2, description=$3, is_active=$4, updated_at=NOW() WHERE id=$5`
		_, err = tx.Exec(ctx, query, name, location, description, isActive, lastID)
	}

	// CHECK: This uses the 'err' from the blocks above
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}

	// 3. Handle Image
	if fileErr == nil {
		uploadDir := "uploads/shops"
		os.MkdirAll(uploadDir, 0755)

		extension := filepath.Ext(file.Filename)
		timestamp := time.Now().Unix()
		newFileName := fmt.Sprintf("shop_%d_%d%s", lastID, timestamp, extension)
		imagePath := filepath.Join(uploadDir, newFileName)
		imageWebPath := filepath.ToSlash(imagePath)

		// Save file and check error immediately
		if errSave := c.SaveUploadedFile(file, imagePath); errSave == nil {
			_, errUpdate := tx.Exec(ctx, `UPDATE shops SET image_url = $1 WHERE id = $2`, imageWebPath, lastID)
			if errUpdate != nil {
				fmt.Println("Warning: Failed to update image path in DB:", errUpdate)
			}
		} else {
			fmt.Println("Warning: Failed to save image file:", errSave)
		}
	}

	// 4. Final Commit
	err = tx.Commit(ctx) // Assign to 'err'
	if err != nil {      // Use 'err'
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Commit failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "id": lastID})
}

// DeleteShop handles deactivating a branch (Soft Delete)
func DeleteShop(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ID string `json:"id" binding:"required"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID is required"})
		return
	}

	query := `UPDATE shops SET is_active = false, updated_at = NOW() WHERE id = $1`
	res, err := dal.DB.Exec(ctx, query, req.ID)

	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Database error"})
		return
	}

	if res.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Shop not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Shop deactivated successfully"})
}

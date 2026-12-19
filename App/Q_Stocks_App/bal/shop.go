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
			SELECT
				id,
				name,
				COALESCE(legal_name, ''),
				location,
				COALESCE(contact_phone, ''),
				COALESCE(description, ''),
				COALESCE(image_url, ''),
				COALESCE(gstin, ''),
				COALESCE(state_code, '33'),
				COALESCE(pincode, ''),
				COALESCE(fssai_no, ''),
				COALESCE(upi_id, ''),
				COALESCE(bank_name, ''),
				COALESCE(bank_acc_no, ''),
				COALESCE(bank_ifsc, ''),
				COALESCE(invoice_prefix, 'QS'),
				is_active
			FROM shops
			WHERE (name ILIKE $1 OR location ILIKE $1)
			ORDER BY id DESC`
		args = append(args, searchTerm)
	} else {
		// Managers/Staff only see shops they are mapped to and that are active
		query = `
			SELECT
				s.id,
				s.name,
				COALESCE(s.legal_name, ''),
				s.location,
				COALESCE(s.contact_phone, ''),
				COALESCE(s.description, ''),
				COALESCE(s.image_url, ''),
				COALESCE(s.gstin, ''),
				COALESCE(s.state_code, '33'),
				COALESCE(s.pincode, ''),
				COALESCE(s.fssai_no, ''),
				COALESCE(s.upi_id, ''),
				COALESCE(s.bank_name, ''),
				COALESCE(s.bank_acc_no, ''),
				COALESCE(s.bank_ifsc, ''),
				COALESCE(s.invoice_prefix, 'QS'),
				s.is_active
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
		var name, legalName, loc, contactPhone, desc, img string
		var gstin, stateCode, pincode, fssaiNo, upiID string
		var bankName, bankAccNo, bankIFSC, invoicePrefix string
		var active bool

		// Scan all columns including Enterprise GST/FSSAI/UPI & is_active boolean
		err := rows.Scan(
			&id,
			&name,
			&legalName,
			&loc,
			&contactPhone,
			&desc,
			&img,
			&gstin,
			&stateCode,
			&pincode,
			&fssaiNo,
			&upiID,
			&bankName,
			&bankAccNo,
			&bankIFSC,
			&invoicePrefix,
			&active,
		)
		if err != nil {
			// Log specific row error but continue processing others
			fmt.Println("Warning: Shop row scan error:", err)
			continue
		}

		shops = append(shops, gin.H{
			"id":             id,
			"name":           name,
			"legal_name":     legalName,
			"location":       loc,
			"contact_phone":  contactPhone,
			"description":    desc,
			"image_url":      img,
			"gstin":          gstin,
			"state_code":     stateCode,
			"pincode":        pincode,
			"fssai_no":       fssaiNo,
			"upi_id":         upiID,
			"bank_name":      bankName,
			"bank_acc_no":    bankAccNo,
			"bank_ifsc":      bankIFSC,
			"invoice_prefix": invoicePrefix,
			"is_active":      active,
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
	name := strings.TrimSpace(c.PostForm("name"))
	legalName := strings.TrimSpace(c.PostForm("legal_name"))
	location := strings.TrimSpace(c.PostForm("location"))
	contactPhone := strings.TrimSpace(c.PostForm("contact_phone"))
	description := strings.TrimSpace(c.PostForm("description"))
	gstin := strings.ToUpper(strings.TrimSpace(c.PostForm("gstin")))
	stateCode := strings.TrimSpace(c.PostForm("state_code"))
	if stateCode == "" {
		stateCode = "33" // Default Tamil Nadu
	}
	pincode := strings.TrimSpace(c.PostForm("pincode"))
	fssaiNo := strings.TrimSpace(c.PostForm("fssai_no"))
	upiID := strings.TrimSpace(c.PostForm("upi_id"))
	bankName := strings.TrimSpace(c.PostForm("bank_name"))
	bankAccNo := strings.TrimSpace(c.PostForm("bank_acc_no"))
	bankIFSC := strings.ToUpper(strings.TrimSpace(c.PostForm("bank_ifsc")))
	invoicePrefix := strings.ToUpper(strings.TrimSpace(c.PostForm("invoice_prefix")))
	if invoicePrefix == "" {
		invoicePrefix = "QS"
	}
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
		query := `
			INSERT INTO shops (
				name, legal_name, location, contact_phone, description,
				gstin, state_code, pincode, fssai_no, upi_id,
				bank_name, bank_acc_no, bank_ifsc, invoice_prefix,
				created_by, is_active
			)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
			RETURNING id`
		err = tx.QueryRow(ctx, query,
			name, legalName, location, contactPhone, description,
			gstin, stateCode, pincode, fssaiNo, upiID,
			bankName, bankAccNo, bankIFSC, invoicePrefix,
			userId, isActive,
		).Scan(&lastID)

		if err == nil {
			// Only create mapping if the insert was successful
			_, err = tx.Exec(ctx, `INSERT INTO shop_user_mapping (user_id, shop_id, is_active) VALUES ($1, $2, true)`, userId, lastID)
		}
	} else {
		// UPDATE Logic
		lastID, _ = strconv.Atoi(idStr)
		query := `
			UPDATE shops
			SET name=$1, legal_name=$2, location=$3, contact_phone=$4, description=$5,
			    gstin=$6, state_code=$7, pincode=$8, fssai_no=$9, upi_id=$10,
			    bank_name=$11, bank_acc_no=$12, bank_ifsc=$13, invoice_prefix=$14,
			    is_active=$15, updated_at=NOW()
			WHERE id=$16`
		_, err = tx.Exec(ctx, query,
			name, legalName, location, contactPhone, description,
			gstin, stateCode, pincode, fssaiNo, upiID,
			bankName, bankAccNo, bankIFSC, invoicePrefix,
			isActive, lastID,
		)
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
	err = tx.Commit(ctx)
	if err != nil {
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
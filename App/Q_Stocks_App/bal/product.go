package bal

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

// GetProducts returns active Products (Goods), Services (SAC) & AMC Plans
func GetProducts(c *gin.Context) {
	ctx := c.Request.Context()

	query := `
		SELECT
			id,
			name,
			COALESCE(category_id, 0),
			COALESCE(uom, 'PCS'),
			base_price,
			COALESCE(purchase_price, 0),
			COALESCE(image_url, ''),
			COALESCE(item_type, 'GOODS'),
			COALESCE(hsn_code, ''),
			COALESCE(sac_code, '998715'),
			COALESCE(gst_rate, 0),
			COALESCE(is_tax_inclusive, true),
			COALESCE(track_serial, false),
			COALESCE(requires_installation, false),
			COALESCE(warranty_months, 0),
			COALESCE(amc_duration_months, 12),
			COALESCE(amc_visits_included, 4),
			COALESCE(model_no, ''),
			COALESCE(barcode, '')
		FROM products
		WHERE is_active = true
		ORDER BY item_type ASC, name ASC`

	rows, err := dal.DB.Query(ctx, query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Database error: " + err.Error()})
		return
	}
	defer rows.Close()

	products := []gin.H{}
	for rows.Next() {
		var id, catId, warrantyMonths, amcDur, amcVisits int
		var name, uom, img, itemType, hsn, sac, modelNo, barcode string
		var price, purchPrice, gstRate float64
		var isIncl, trackSn, reqInstall bool

		if err := rows.Scan(
			&id, &name, &catId, &uom, &price, &purchPrice, &img,
			&itemType, &hsn, &sac, &gstRate, &isIncl, &trackSn, &reqInstall,
			&warrantyMonths, &amcDur, &amcVisits, &modelNo, &barcode,
		); err == nil {
			products = append(products, gin.H{
				"id":                    id,
				"name":                  name,
				"category_id":           catId,
				"uom":                   uom,
				"base_price":            price,
				"purchase_price":        purchPrice,
				"image_url":             img,
				"item_type":             itemType,
				"hsn_code":              hsn,
				"sac_code":              sac,
				"gst_rate":              gstRate,
				"is_tax_inclusive":      isIncl,
				"track_serial":          trackSn,
				"requires_installation": reqInstall,
				"warranty_months":       warrantyMonths,
				"amc_duration_months":   amcDur,
				"amc_visits_included":   amcVisits,
				"model_no":              modelNo,
				"barcode":               barcode,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": products})
}

// SaveProduct handles Insert & Update for Goods, Services (SAC) & AMC Plans
func SaveProduct(c *gin.Context) {
	ctx := c.Request.Context()

	idStr := c.PostForm("id")
	name := strings.TrimSpace(c.PostForm("name"))
	catId, _ := strconv.Atoi(c.PostForm("category_id"))
	uom := strings.TrimSpace(c.PostForm("uom"))
	if uom == "" {
		uom = "PCS"
	}
	price, _ := strconv.ParseFloat(c.PostForm("base_price"), 64)
	purchPrice, _ := strconv.ParseFloat(c.PostForm("purchase_price"), 64)

	itemType := strings.ToUpper(strings.TrimSpace(c.PostForm("item_type")))
	if itemType == "" {
		itemType = "GOODS"
	}
	hsnCode := strings.TrimSpace(c.PostForm("hsn_code"))
	sacCode := strings.TrimSpace(c.PostForm("sac_code"))
	if sacCode == "" && itemType != "GOODS" {
		sacCode = "998715"
	}
	gstRate, _ := strconv.ParseFloat(c.PostForm("gst_rate"), 64)
	isIncl := c.PostForm("is_tax_inclusive") != "false"
	trackSerial := c.PostForm("track_serial") == "true"
	reqInstall := c.PostForm("requires_installation") == "true"
	warrantyMonths, _ := strconv.Atoi(c.PostForm("warranty_months"))
	amcDur, _ := strconv.Atoi(c.PostForm("amc_duration_months"))
	amcVisits, _ := strconv.Atoi(c.PostForm("amc_visits_included"))
	modelNo := strings.TrimSpace(c.PostForm("model_no"))
	barcode := strings.TrimSpace(c.PostForm("barcode"))

	file, fileErr := c.FormFile("image")

	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "DB Transaction Error"})
		return
	}
	defer tx.Rollback(ctx)

	var productID int
	isNew := idStr == "" || idStr == "0"

	if isNew {
		query := `
			INSERT INTO products (
				name, category_id, uom, base_price, purchase_price,
				item_type, hsn_code, sac_code, gst_rate, is_tax_inclusive,
				track_serial, requires_installation, warranty_months,
				amc_duration_months, amc_visits_included, model_no, barcode, is_active
			)
			VALUES ($1, NULLIF($2, 0), $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, true)
			RETURNING id`
		err = tx.QueryRow(ctx, query,
			name, catId, uom, price, purchPrice,
			itemType, hsnCode, sacCode, gstRate, isIncl,
			trackSerial, reqInstall, warrantyMonths,
			amcDur, amcVisits, modelNo, barcode,
		).Scan(&productID)
	} else {
		productID, _ = strconv.Atoi(idStr)
		query := `
			UPDATE products
			SET name=$1, category_id=NULLIF($2, 0), uom=$3, base_price=$4, purchase_price=$5,
			    item_type=$6, hsn_code=$7, sac_code=$8, gst_rate=$9, is_tax_inclusive=$10,
			    track_serial=$11, requires_installation=$12, warranty_months=$13,
			    amc_duration_months=$14, amc_visits_included=$15, model_no=$16, barcode=$17
			WHERE id=$18`
		_, err = tx.Exec(ctx, query,
			name, catId, uom, price, purchPrice,
			itemType, hsnCode, sacCode, gstRate, isIncl,
			trackSerial, reqInstall, warrantyMonths,
			amcDur, amcVisits, modelNo, barcode, productID,
		)
	}

	if err != nil {
		log.Printf("❌ SaveProduct DB Error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to save product: " + err.Error()})
		return
	}

	if fileErr == nil {
		uploadDir := "uploads/products"
		os.MkdirAll(uploadDir, 0755)
		extension := filepath.Ext(file.Filename)
		newFileName := fmt.Sprintf("prod_%d_%d%s", productID, time.Now().Unix(), extension)
		imagePath := filepath.Join(uploadDir, newFileName)
		imageWebPath := filepath.ToSlash(imagePath)

		if err := c.SaveUploadedFile(file, imagePath); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to save image file"})
			return
		}
		_, err = tx.Exec(ctx, `UPDATE products SET image_url = $1 WHERE id = $2`, imageWebPath, productID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to update image path"})
			return
		}
	} else {
		existingImg := c.PostForm("existing_image")
		if existingImg != "" && !isNew {
			_, _ = tx.Exec(ctx, `UPDATE products SET image_url = $1 WHERE id = $2`, existingImg, productID)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Transaction commit failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Catalog updated",
		"id":      productID,
	})
}

func DeleteProduct(c *gin.Context) {
	var req struct {
		ID interface{} `json:"id" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID is required"})
		return
	}

	productID := AnyToInt(req.ID)
	res, err := dal.DB.Exec(c.Request.Context(), `UPDATE products SET is_active = false WHERE id = $1`, productID)
	if err != nil {
		log.Printf("❌ DeleteProduct SQL Error: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Database error: " + err.Error()})
		return
	}
	if res.RowsAffected() == 0 {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Product not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"success": true})
}
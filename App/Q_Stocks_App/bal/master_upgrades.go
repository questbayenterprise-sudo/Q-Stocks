package bal

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

// GetProductsEnterprise returns Products + Services (SAC) + AMC Plans with GST 2.0 fields
func GetProductsEnterprise(c *gin.Context) {
	ctx := c.Request.Context()
	query := `
		SELECT
			id, name, COALESCE(category_id, 0), COALESCE(uom, 'PCS'), base_price,
			COALESCE(image_url, ''), COALESCE(item_type, 'GOODS'),
			COALESCE(hsn_code, ''), COALESCE(sac_code, ''),
			COALESCE(gst_rate, 0), COALESCE(is_tax_inclusive, true),
			COALESCE(track_serial, false), COALESCE(warranty_months, 0),
			COALESCE(purchase_price, 0), COALESCE(requires_installation, false)
		FROM products
		WHERE is_active = true
		ORDER BY item_type ASC, name ASC`

	rows, err := dal.DB.Query(ctx, query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer rows.Close()

	list := []gin.H{}
	for rows.Next() {
		var id, catID, warMonths int
		var name, uom, img, itemType, hsn, sac string
		var price, gstRate, purchPrice float64
		var isIncl, trackSn, reqInstall bool
		if err := rows.Scan(&id, &name, &catID, &uom, &price, &img, &itemType, &hsn, &sac, &gstRate, &isIncl, &trackSn, &warMonths, &purchPrice, &reqInstall); err == nil {
			list = append(list, gin.H{
				"id": id, "name": name, "category_id": catID, "uom": uom,
				"base_price": price, "image_url": img, "item_type": itemType,
				"hsn_code": hsn, "sac_code": sac, "gst_rate": gstRate,
				"is_tax_inclusive": isIncl, "track_serial": trackSn,
				"warranty_months": warMonths, "purchase_price": purchPrice,
				"requires_installation": reqInstall,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": list})
}

// CreateCustomerEnterprise supports B2B/B2C, GSTIN & auto State Code extraction
func CreateCustomerEnterprise(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		Name         string `json:"name" binding:"required"`
		Phone        string `json:"phone"`
		Address      string `json:"address"`
		CustomerType string `json:"customer_type"`
		Gstin        string `json:"gstin"`
		StateCode    string `json:"state_code"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}
	req.Gstin = strings.ToUpper(strings.TrimSpace(req.Gstin))
	if req.Gstin != "" && len(req.Gstin) >= 2 {
		req.CustomerType = "B2B"
		req.StateCode = req.Gstin[:2]
	}
	if req.CustomerType == "" {
		req.CustomerType = "B2C"
	}
	if req.StateCode == "" {
		req.StateCode = "33"
	}

	var id int
	err := dal.DB.QueryRow(ctx, `
		INSERT INTO customers (name, phone, address, customer_type, gstin, state_code, current_balance, is_active)
		VALUES ($1,$2,$3,$4,NULLIF($5,''),$6,0,true) RETURNING id`,
		req.Name, req.Phone, req.Address, req.CustomerType, req.Gstin, req.StateCode).Scan(&id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": gin.H{"id": id, "name": req.Name}})
}
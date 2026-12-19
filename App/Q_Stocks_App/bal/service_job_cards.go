package bal

import (
	"fmt"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	dal "github.com/qsports/q-stocks-app/dal"
)

type JobCardItemReq struct {
	ProductID     *int    `json:"product_id"`
	ItemName      string  `json:"item_name"`
	ItemType      string  `json:"item_type"` // 'GOODS' | 'SERVICE'
	HsnSacCode    string  `json:"hsn_sac_code"`
	Qty           float64 `json:"qty"`
	Rate          float64 `json:"rate"`
	GstRate       float64 `json:"gst_rate"`
	IsCoveredFree bool    `json:"is_covered_free"`
	SerialNo      string  `json:"serial_no"`
	LineTotal     float64 `json:"line_total"`
}

func GetJobCards(c *gin.Context) {
	ctx := c.Request.Context()
	shopID := AnyToInt(c.Query("shop_id"))
	status := c.Query("status")

	query := `
		SELECT
			j.id, j.job_no, j.job_type, j.shop_id, j.customer_id,
			c.name as customer_name, COALESCE(c.phone, ''),
			j.product_name, COALESCE(j.serial_no, ''), j.warranty_status,
			j.reported_issue, COALESCE(j.diagnosis_notes, ''),
			COALESCE(u.username, 'Unassigned') as tech_name,
			j.estimated_cost, j.status, j.priority,
			TO_CHAR(j.created_at, 'YYYY-MM-DD HH24:MI')
		FROM service_job_cards j
		JOIN customers c ON c.id = j.customer_id
		LEFT JOIN users u ON u.id = j.assigned_tech_id
		WHERE ($1 = 0 OR j.shop_id = $1)
		  AND ($2 = '' OR j.status = $2)
		ORDER BY j.created_at DESC`

	rows, err := dal.DB.Query(ctx, query, shopID, status)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}

	jobs := []gin.H{}
	jobIDs := []int{}

	for rows.Next() {
		var id, sID, cID int
		var jobNo, jobType, custName, custPhone, prodName, sn, warStatus, issue, diag, tech, st, prio, createdAt string
		var estCost float64
		if err := rows.Scan(&id, &jobNo, &jobType, &sID, &cID, &custName, &custPhone, &prodName, &sn, &warStatus, &issue, &diag, &tech, &estCost, &st, &prio, &createdAt); err == nil {
			jobIDs = append(jobIDs, id)
			jobs = append(jobs, gin.H{
				"id": id, "job_no": jobNo, "job_type": jobType, "shop_id": sID, "customer_id": cID,
				"customer_name": custName, "customer_phone": custPhone, "product_name": prodName,
				"serial_no": sn, "warranty_status": warStatus, "reported_issue": issue,
				"diagnosis_notes": diag, "tech_name": tech, "estimated_cost": estCost,
				"status": st, "priority": prio, "created_at": createdAt,
				"items": []gin.H{},
			})
		}
	}
	rows.Close()

	// Batch fetch all job_card_items in a single query (avoids N+1 queries)
	if len(jobIDs) > 0 {
		itemsMap := map[int][]gin.H{}
		itemRows, itemErr := dal.DB.Query(ctx, `
			SELECT job_card_id, product_id, item_name, item_type, hsn_sac_code,
			       qty, rate, gst_rate, is_covered_free, COALESCE(serial_no, ''), line_total
			FROM job_card_items
			WHERE job_card_id = ANY($1)
			ORDER BY id ASC`, jobIDs)

		if itemErr == nil {
			for itemRows.Next() {
				var jcID int
				var pID *int
				var iName, iType, hsnSac, iSerial string
				var iQty, iRate, iGst, iTotal float64
				var isFree bool
				if err := itemRows.Scan(&jcID, &pID, &iName, &iType, &hsnSac, &iQty, &iRate, &iGst, &isFree, &iSerial, &iTotal); err == nil {
					itemsMap[jcID] = append(itemsMap[jcID], gin.H{
						"product_id":      pID,
						"item_name":       iName,
						"item_type":       iType,
						"hsn_sac_code":    hsnSac,
						"qty":             iQty,
						"rate":            iRate,
						"gst_rate":        iGst,
						"is_covered_free": isFree,
						"serial_no":       iSerial,
						"line_total":      iTotal,
					})
				}
			}
			itemRows.Close()

			for i := range jobs {
				if jID, ok := jobs[i]["id"].(int); ok {
					if list, exists := itemsMap[jID]; exists {
						jobs[i]["items"] = list
					}
				}
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"success": true, "data": jobs})
}

func SaveJobCard(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		ShopID         int              `json:"shop_id" binding:"required"`
		CustomerID     int              `json:"customer_id" binding:"required"`
		JobType        string           `json:"job_type"`
		ProductID      *int             `json:"product_id"`
		ProductName    string           `json:"product_name" binding:"required"`
		SerialNo       string           `json:"serial_no"`
		WarrantyStatus string           `json:"warranty_status"`
		ReportedIssue  string           `json:"reported_issue" binding:"required"`
		DiagnosisNotes string           `json:"diagnosis_notes"`
		AssignedTechID *int             `json:"assigned_tech_id"`
		EstimatedCost  float64          `json:"estimated_cost"`
		Priority       string           `json:"priority"`
		CreatedBy      *int             `json:"created_by"`
		Items          []JobCardItemReq `json:"items"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
		return
	}
	if req.JobType == "" {
		req.JobType = "REPAIR"
	}
	if req.WarrantyStatus == "" {
		req.WarrantyStatus = "OUT_OF_WARRANTY"
	}
	if req.Priority == "" {
		req.Priority = "NORMAL"
	}

	tx, err := dal.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "DB error"})
		return
	}
	defer tx.Rollback(ctx)

	jobNo := fmt.Sprintf("JOB-%d", time.Now().UnixMilli()%10000000)
	var jobID int
	q := `
		INSERT INTO service_job_cards (
			job_no, job_type, shop_id, customer_id, product_id, product_name,
			serial_no, warranty_status, reported_issue, diagnosis_notes,
			assigned_tech_id, estimated_cost, priority, status, created_by
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'OPEN',$14)
		RETURNING id`
	err = tx.QueryRow(ctx, q,
		jobNo, req.JobType, req.ShopID, req.CustomerID, req.ProductID, req.ProductName,
		req.SerialNo, req.WarrantyStatus, req.ReportedIssue, req.DiagnosisNotes,
		req.AssignedTechID, req.EstimatedCost, req.Priority, req.CreatedBy,
	).Scan(&jobID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}

	for _, it := range req.Items {
		if it.HsnSacCode == "" {
			it.HsnSacCode = "998715"
		}
		if it.ItemType == "" {
			it.ItemType = "SERVICE"
		}
		_, err = tx.Exec(ctx, `
			INSERT INTO job_card_items (job_card_id, product_id, item_name, item_type, hsn_sac_code, qty, rate, gst_rate, is_covered_free, serial_no, line_total)
			VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
			jobID, it.ProductID, it.ItemName, it.ItemType, it.HsnSacCode, it.Qty, it.Rate, it.GstRate, it.IsCoveredFree, it.SerialNo, it.LineTotal)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Failed to save job card item"})
			return
		}
	}

	if err = tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Commit failed"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "id": jobID, "job_no": jobNo})
}

func UpdateJobCardStatus(c *gin.Context) {
	ctx := c.Request.Context()
	var req struct {
		JobID          int    `json:"job_id" binding:"required"`
		Status         string `json:"status" binding:"required"`
		DiagnosisNotes string `json:"diagnosis_notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Invalid input"})
		return
	}

	_, err := dal.DB.Exec(ctx, `
		UPDATE service_job_cards
		SET status = $1,
		    diagnosis_notes = COALESCE(NULLIF($2, ''), diagnosis_notes),
		    completed_at = CASE WHEN $1 IN ('READY','DELIVERED','BILLED') THEN NOW() ELSE completed_at END
		WHERE id = $3`, req.Status, req.DiagnosisNotes, req.JobID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "message": "Job status updated"})
}

func GetAmcContracts(c *gin.Context) {
	ctx := c.Request.Context()
	rows, err := dal.DB.Query(ctx, `
		SELECT a.id, a.contract_no, c.name, a.covered_product, COALESCE(a.serial_no, ''),
		       a.amc_type, TO_CHAR(a.start_date, 'YYYY-MM-DD'), TO_CHAR(a.end_date, 'YYYY-MM-DD'),
		       a.total_visits, a.completed_visits, a.contract_value, a.status
		FROM amc_contracts a
		JOIN customers c ON c.id = a.customer_id
		ORDER BY a.end_date ASC`)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	defer rows.Close()

	list := []gin.H{}
	for rows.Next() {
		var id, totV, compV int
		var cNo, cust, prod, sn, amcType, sDate, eDate, status string
		var val float64
		if err := rows.Scan(&id, &cNo, &cust, &prod, &sn, &amcType, &sDate, &eDate, &totV, &compV, &val, &status); err == nil {
			list = append(list, gin.H{
				"id": id, "contract_no": cNo, "customer_name": cust, "covered_product": prod,
				"serial_no": sn, "amc_type": amcType, "start_date": sDate, "end_date": eDate,
				"total_visits": totV, "completed_visits": compV, "contract_value": val, "status": status,
			})
		}
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "data": list})
}
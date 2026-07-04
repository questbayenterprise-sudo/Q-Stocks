import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:sqflite/sqflite.dart';

import '../../../../core/database/database_helper.dart';

class SyncService {
  final String baseUrl = "http://192.168.1.5:5000/api";

  // Check if laptop is reachable
  Future<bool> checkServerConnection() async {
    try {
      final response = await http.get(Uri.parse("$baseUrl/status")).timeout(const Duration(seconds: 2));
      return response.statusCode == 200;
    } catch (_) {
      return false;
    }
  }

  // Get counts of records where sync_status = 0
  Future<Map<String, int>> getPendingCounts() async {
    final db = await DatabaseHelper.instance.database;
    
    final customers = await db.rawQuery('SELECT COUNT(*) FROM customers WHERE sync_status = 0');
    final sales = await db.rawQuery('SELECT COUNT(*) FROM orders WHERE sync_status = 0');
    final expenses = await db.rawQuery('SELECT COUNT(*) FROM expenses WHERE sync_status = 0');

    return {
      'customers': Sqflite.firstIntValue(customers) ?? 0,
      'sales': Sqflite.firstIntValue(sales) ?? 0,
      'expenses': Sqflite.firstIntValue(expenses) ?? 0,
    };
  }

  // The sequential sync orchestration
  Future<void> performFullSync({required Function(String) onProgress}) async {
    onProgress("Syncing Customers...");
    await _syncEntity("customers", "/SyncCustomers");

    onProgress("Syncing Sales...");
    await _syncSales(); // Sales are special because of nested items

    onProgress("Syncing Expenses...");
    await _syncEntity("expenses", "/SyncExpenses");
  }

  // Generic sync for flat tables (Customers, Expenses, etc.)
  Future<void> _syncEntity(String tableName, String endpoint) async {
    final db = await DatabaseHelper.instance.database;
    final List<Map<String, dynamic>> pending = await db.query(tableName, where: 'sync_status = ?', whereArgs: [0]);

    if (pending.isEmpty) return;

    final response = await http.post(
      Uri.parse("$baseUrl$endpoint"),
      headers: {"Content-Type": "application/json"},
      body: jsonEncode({tableName: pending}),
    );

    if (response.statusCode == 200) {
      await db.update(tableName, {'sync_status': 1}, where: 'sync_status = ?', whereArgs: [0]);
    } else {
      throw "Failed to sync $tableName";
    }
  }

  // Specific sync for Sales with Items
  Future<void> _syncSales() async {
    final db = await DatabaseHelper.instance.database;
    
    // 1. Fetch pending sales
    final List<Map<String, dynamic>> pendingSales = await db.query('orders', where: 'sync_status = ?', whereArgs: [0]);
    if (pendingSales.isEmpty) return;

    List<Map<String, dynamic>> fullSalesData = [];

    for (var sale in pendingSales) {
      // 2. Fetch items for each sale
      final List<Map<String, dynamic>> items = await db.query('order_items', where: 'order_uuid = ?', whereArgs: [sale['uuid']]);
      
      var saleMap = Map<String, dynamic>.from(sale);
      saleMap['items'] = items;
      fullSalesData.add(saleMap);
    }

    final response = await http.post(
      Uri.parse("$baseUrl/SyncSales"),
      headers: {"Content-Type": "application/json"},
      body: jsonEncode({"sales": fullSalesData}),
    );

    if (response.statusCode == 200) {
      await db.update('orders', {'sync_status': 1}, where: 'sync_status = ?', whereArgs: [0]);
    } else {
      throw "Failed to sync Sales";
    }
  }
}
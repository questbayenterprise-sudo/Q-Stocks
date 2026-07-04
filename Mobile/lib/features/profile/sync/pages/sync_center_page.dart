import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'sync_service.dart'; // We will define this logic below

class SyncCenterPage extends StatefulWidget {
  const SyncCenterPage({super.key});

  @override
  State<SyncCenterPage> createState() => _SyncCenterPageState();
}

class _SyncCenterPageState extends State<SyncCenterPage> {
  final SyncService _syncService = SyncService();

  bool _isSyncing = false;
  bool _isServerOnline = false;
  
  // Data counts
  int _pendingCustomers = 0;
  int _pendingSales = 0;
  int _pendingExpenses = 0;
  String _lastSyncStr = "Never";

  @override
  void initState() {
    super.initState();
    _refreshStatus();
  }

  // Initial load to check server and count pending items
  Future<void> _refreshStatus() async {
    final isOnline = await _syncService.checkServerConnection();
    final counts = await _syncService.getPendingCounts();
    // Assuming you store last sync in a local SharedPref or Database
    // final lastSync = await _syncService.getLastSyncTime(); 

    setState(() {
      _isServerOnline = isOnline;
      _pendingCustomers = counts['customers'] ?? 0;
      _pendingSales = counts['sales'] ?? 0;
      _pendingExpenses = counts['expenses'] ?? 0;
    });
  }

  Future<void> _handleSync() async {
    if (!_isServerOnline) {
      _showError("Server is offline. Turn on the Laptop and check Wi-Fi.");
      return;
    }

    setState(() => _isSyncing = true);

    try {
      // THE SEQUENTIAL SYNC PROCESS
      // 1. Customers -> 2. Sales -> 3. Expenses -> 4. Stock Adjustments
      await _syncService.performFullSync(
        onProgress: (message) {
          debugPrint(message); // You can show this in a snackbar or text
        }
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text("✅ All data synced successfully!")),
        );
      }
    } catch (e) {
      _showError("Sync Failed: $e");
    } finally {
      await _refreshStatus();
      setState(() => _isSyncing = false);
    }
  }

  void _showError(String msg) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text("Sync Error"),
        content: Text(msg),
        actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text("OK"))],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text("Sync Center", style: TextStyle(fontWeight: FontWeight.bold)),
        actions: [
          IconButton(onPressed: _isSyncing ? null : _refreshStatus, icon: const Icon(Icons.refresh))
        ],
      ),
      body: Column(
        children: [
          // 1. Connection Status Card
          _buildConnectionHeader(),

          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(20),
              children: [
                const Text(
                  "PENDING TRANSACTIONS",
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Colors.grey, letterSpacing: 1.2),
                ),
                const SizedBox(height: 15),
                
                _buildSyncTile("Customers", _pendingCustomers, Icons.people_alt_outlined),
                _buildSyncTile("Sales & Bills", _pendingSales, Icons.receipt_long_outlined),
                _buildSyncTile("Expenses", _pendingExpenses, Icons.account_balance_wallet_outlined),
                
                const SizedBox(height: 30),
                
                // Last Sync Info
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.grey.withOpacity(0.05),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.history, color: Colors.grey, size: 20),
                      const SizedBox(width: 10),
                      const Text("Last successful sync:", style: TextStyle(color: Colors.grey)),
                      const Spacer(),
                      Text(_lastSyncStr, style: const TextStyle(fontWeight: FontWeight.bold)),
                    ],
                  ),
                )
              ],
            ),
          ),

          // 2. The Main Action Button
          _buildSyncButton(),
        ],
      ),
    );
  }

  Widget _buildConnectionHeader() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: _isServerOnline ? Colors.green.withOpacity(0.1) : Colors.red.withOpacity(0.1),
        border: Border(bottom: BorderSide(color: _isServerOnline ? Colors.green.shade200 : Colors.red.shade200)),
      ),
      child: Row(
        children: [
          Icon(
            _isServerOnline ? Icons.dns_rounded : Icons.dns_outlined,
            color: _isServerOnline ? Colors.green : Colors.red,
            size: 40,
          ),
          const SizedBox(width: 20),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _isServerOnline ? "Laptop Server Connected" : "Laptop Server Offline",
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18, color: _isServerOnline ? Colors.green.shade800 : Colors.red.shade800),
              ),
              const Text("Target IP: 192.168.1.5", style: TextStyle(color: Colors.grey)),
            ],
          )
        ],
      ),
    );
  }

  Widget _buildSyncTile(String title, int count, IconData icon) {
    bool hasData = count > 0;
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: BorderSide(color: Colors.grey.shade200)),
      child: ListTile(
        leading: Icon(icon, color: hasData ? Colors.orange : Colors.grey),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
        trailing: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: hasData ? Colors.orange.withOpacity(0.1) : Colors.green.withOpacity(0.1),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            hasData ? "$count Pending" : "Up to date",
            style: TextStyle(color: hasData ? Colors.orange : Colors.green, fontWeight: FontWeight.bold, fontSize: 12),
          ),
        ),
      ),
    );
  }

  Widget _buildSyncButton() {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: SizedBox(
        width: double.infinity,
        height: 60,
        child: ElevatedButton(
          onPressed: (_isSyncing || !_isServerOnline) ? null : _handleSync,
          style: ElevatedButton.styleFrom(
            backgroundColor: Colors.teal,
            disabledBackgroundColor: Colors.grey.shade300,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
            elevation: 0,
          ),
          child: _isSyncing 
            ? const Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  CircularProgressIndicator(color: Colors.white, strokeWidth: 3),
                  SizedBox(width: 15),
                  Text("SYNCING...", style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                ],
              )
            : const Text("SYNC NOW", style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 16)),
        ),
      ),
    );
  }
}
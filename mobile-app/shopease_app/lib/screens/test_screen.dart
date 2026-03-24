import 'package:flutter/material.dart';
import '../services/api_service.dart';

class TestScreen extends StatefulWidget {
  const TestScreen({super.key});

  @override
  State<TestScreen> createState() => _TestScreenState();
}

class _TestScreenState extends State<TestScreen> {
  String _result = 'Testing API connection...';

  @override
  void initState() {
    super.initState();
    _testApi();
  }

  Future<void> _testApi() async {
    try {
      print('Testing API connection...');
      print('Using baseUrl: ${ApiService.baseUrl}');
      
      // Test health endpoint
      final response = await ApiService.makeGetRequest('/health');
      setState(() {
        _result = 'API Connected: ${response['message']}';
      });
      print('API Test Success: $response');
    } catch (e) {
      setState(() {
        _result = 'API Failed: $e';
      });
      print('API Test Failed: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('API Test'),
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                'API Test Result:',
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 20),
              Text(
                _result,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 20),
              ElevatedButton(
                onPressed: _testApi,
                child: const Text('Test Again'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

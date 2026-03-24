import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'providers/auth_provider.dart';
import 'providers/cart_provider.dart';
import 'providers/product_provider.dart';
import 'providers/wishlist_provider.dart';
import 'providers/theme_provider.dart';
import 'screens/auth/login_screen.dart';
import 'screens/home/home_screen.dart';
import 'screens/cart/cart_screen.dart';
import 'screens/orders/orders_screen.dart';
import 'screens/profile/profile_screen.dart';
import 'screens/wishlist/wishlist_screen.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return ChangeNotifierProvider(
      create: (context) => ThemeProvider(),
      child: Consumer<ThemeProvider>(
        builder: (context, themeProvider, child) {
          return ChangeNotifierProvider(
            create: (context) => AuthProvider()..init(),
            child: Consumer<AuthProvider>(
              builder: (context, authProvider, child) {
                return ChangeNotifierProvider(
                  create: (context) => CartProvider()..init(),
                  child: ChangeNotifierProvider(
                    create: (context) => WishlistProvider()..init(),
                    child: ChangeNotifierProvider(
                      create: (context) => ProductProvider()..init(),
                      child: MaterialApp(
                        title: 'ShopEase',
                        debugShowCheckedModeBanner: false,
                        theme: themeProvider.lightTheme,
                        darkTheme: themeProvider.darkTheme,
                        themeMode: themeProvider.themeMode,
                        home: const AuthWrapper(),
                        routes: {
                          '/login': (context) => const LoginScreen(),
                          '/home': (context) => const HomeScreen(),
                          '/cart': (context) => const CartScreen(),
                          '/orders': (context) => const OrdersScreen(),
                          '/profile': (context) => const ProfileScreen(),
                          '/wishlist': (context) => const WishlistScreen(),
                        },
                      ),
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}

class AuthWrapper extends StatefulWidget {
  const AuthWrapper({super.key});

  @override
  State<AuthWrapper> createState() => _AuthWrapperState();
}

class _AuthWrapperState extends State<AuthWrapper> {
  @override
  void initState() {
    super.initState();
    _initializeApp();
  }

  Future<void> _initializeApp() async {
    final authProvider = Provider.of<AuthProvider>(context, listen: false);
    final themeProvider = Provider.of<ThemeProvider>(context, listen: false);
    
    await authProvider.init();
    await themeProvider.loadTheme();
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<AuthProvider>(
      builder: (context, authProvider, child) {
        if (authProvider.loading) {
          return Scaffold(
            body: Center(
              child: CircularProgressIndicator(),
            ),
          );
        }

        // Always show HomeScreen - no login required to browse
        return const HomeScreen();
      },
    );
  }
}

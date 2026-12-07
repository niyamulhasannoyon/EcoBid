# EcoBid Android Release ProGuard / R8 Rules
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable

# Capacitor Core & Bridge WebView JavascriptInterface
-keep class com.getcapacitor.** { *; }
-keepclassmembers class com.getcapacitor.** { *; }
-keep class com.capacitorjs.** { *; }
-keepclassmembers class com.capacitorjs.** { *; }
-keep class bd.ecobid.app.** { *; }

-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * {
    @com.getcapacitor.annotation.CapacitorPlugin <init>(...);
    @com.getcapacitor.PluginMethod <methods>;
}

# Cordova compatibility bridge included by Capacitor
-keep class org.apache.cordova.** { *; }
-dontwarn org.apache.cordova.**
-dontwarn com.getcapacitor.**

# AndroidX WebKit & SplashScreen
-keep class androidx.webkit.** { *; }
-keep class androidx.core.splashscreen.** { *; }

# Capacitor Push Notifications & Firebase Cloud Messaging
-keep class com.capacitorjs.plugins.pushnotifications.** { *; }
-keepclassmembers class com.capacitorjs.plugins.pushnotifications.** { *; }
-keep class com.google.firebase.messaging.** { *; }
-keepclassmembers class com.google.firebase.messaging.** { *; }
-keep class com.google.firebase.iid.** { *; }
-keep class com.google.android.gms.tasks.** { *; }
-dontwarn com.google.firebase.**
-dontwarn com.google.android.gms.**

# Strip verbose, debug, and info Log calls in release builds while keeping Log.w and Log.e
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
}

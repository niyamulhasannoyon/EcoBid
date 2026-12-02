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

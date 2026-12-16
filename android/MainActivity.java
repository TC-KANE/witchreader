package com.covenantdevs.witchreader;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
import android.util.Base64;
import java.io.*;
import java.util.ArrayList;
import android.os.Build;
import android.os.Environment;
import android.os.storage.StorageManager;
import android.os.storage.StorageVolume;
import android.provider.Settings;
import android.Manifest;
import android.content.pm.PackageManager;
import java.util.LinkedHashSet;

public final class MainActivity extends Activity {
 private WebView web;
 private final StringBuilder journal=new StringBuilder();
 private ValueCallback<Uri[]> pending;
 private static final String HOME="https://appassets.androidplatform.net/WitchReader.html";
 private final BookScan scanner=new BookScan();
 private boolean permissionPending;
 private boolean canScan(){
  if(Build.VERSION.SDK_INT>=30)return Environment.isExternalStorageManager();
  return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE)==PackageManager.PERMISSION_GRANTED;
 }
 private void permissionResult(){
  if(permissionPending){
   permissionPending=false;
   web.evaluateJavascript("window.scanPermissionResult && window.scanPermissionResult("+canScan()+")",null);
  }
 }
 @Override public void onRequestPermissionsResult(int code,String[] names,int[] results){
  super.onRequestPermissionsResult(code,names,results);
  if(code==12)permissionResult();
 }
 // The picker receives opaque indices. Only the native scanner resolves a file path.
 public final class DeviceBooks {
  @JavascriptInterface public boolean allowed(){return canScan();}
  @JavascriptInterface public boolean broad(){return Build.VERSION.SDK_INT>=30;}
  @JavascriptInterface public void request(){
   runOnUiThread(()->{
    if(permissionPending)return;
    permissionPending=true;
    if(canScan()){permissionResult();return;}
    try{
     if(Build.VERSION.SDK_INT>=30){
      Intent access=new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,Uri.parse("package:"+getPackageName()));
      startActivityForResult(access,12);
     }else requestPermissions(new String[]{Manifest.permission.READ_EXTERNAL_STORAGE},12);
    }catch(Exception e){permissionResult();}
   });
  }
  @JavascriptInterface public int start(){
   if(!canScan())return -1;
   LinkedHashSet<File> roots=new LinkedHashSet<>();
   roots.add(Environment.getExternalStorageDirectory());
   if(Build.VERSION.SDK_INT>=30){
    StorageManager storage=(StorageManager)getSystemService(STORAGE_SERVICE);
    for(StorageVolume volume:storage.getStorageVolumes()){
     File root=volume.getDirectory();
     if(root!=null)roots.add(root);
    }
   }else{
    for(File folder:getExternalFilesDirs(null)){
     if(folder==null)continue;
     int index=folder.getPath().indexOf("/Android/data/");
     if(index>0)roots.add(new File(folder.getPath().substring(0,index)));
    }
   }
   return scanner.start(roots);
  }
  @JavascriptInterface public String page(int id,int offset){return scanner.page(id,offset);}
  @JavascriptInterface public boolean open(int id,int index){return canScan()&&scanner.open(id,index);}
  @JavascriptInterface public String read(int id){return scanner.read(id);}
  @JavascriptInterface public void close(int id){scanner.close(id);}
  @JavascriptInterface public void stop(int id){scanner.stop(id);}
  @JavascriptInterface public void clear(int id){scanner.clear(id);}
 }
 // Library copies use only content hashes as names.
 public final class ReaderFiles {
  private File file(String key) throws IOException {
   if(!key.matches("[a-f0-9]{64}(\\.jpg)?"))throw new IOException();
   return new File(getFilesDir(),key);
  }
  @JavascriptInterface public synchronized void backup(String data,boolean reset,boolean finish){
   if(reset)journal.setLength(0);
   if(journal.length()+data.length()>12000000)return;
   journal.append(data);
   if(finish)runOnUiThread(()->{
    Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,"WitchReader.json");
    try{startActivityForResult(save,11);}catch(Exception ex){notifyUser("No se pudo abrir el selector.");}
   });
  }
  @JavascriptInterface public boolean start(String key){
   try(FileOutputStream out=new FileOutputStream(file(key))){out.flush();return true;}catch(IOException ex){return false;}
  }
  @JavascriptInterface public boolean append(String key,String data){
   try(FileOutputStream out=new FileOutputStream(file(key),true)){out.write(Base64.decode(data,Base64.NO_WRAP));return true;}catch(Exception ex){return false;}
  }
  @JavascriptInterface public long size(String key){
   try{File f=file(key);return f.exists()?f.length():-1;}catch(IOException ex){return -1;}
  }
  @JavascriptInterface public String chunk(String key,int start){
   try(RandomAccessFile f=new RandomAccessFile(file(key),"r")){
    f.seek(start);byte[] bytes=new byte[(int)Math.min(65536,f.length()-start)];f.readFully(bytes);
    return Base64.encodeToString(bytes,Base64.NO_WRAP);
   }catch(Exception ex){return "";}
  }
  @JavascriptInterface public void remove(String key){try{file(key).delete();}catch(IOException ignored){}}
 }
 @Override public void onCreate(Bundle state){
  super.onCreate(state);web=new WebView(this);
  web.setBackgroundColor(0xff0a0908);
  web.setOnApplyWindowInsetsListener((v,insets)->{
   v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
   return insets.consumeSystemWindowInsets();
  });
  setContentView(web);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);
  s.setCacheMode(WebSettings.LOAD_NO_CACHE);
  web.addJavascriptInterface(new DeviceBooks(),"DeviceBooks");
  web.addJavascriptInterface(new ReaderFiles(),"ReaderFiles");
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){return true;}
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest req){
    try{if(HOME.equals(req.getUrl().toString()))return new WebResourceResponse("text/html","utf-8",getAssets().open("WitchReader.html"));}catch(IOException ignored){}
    return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams params){
    if(pending!=null)pending.onReceiveValue(null);pending=cb;
    Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE);
    if(params.getMode()==FileChooserParams.MODE_OPEN_MULTIPLE)
     pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/pdf","application/epub+zip","application/octet-stream","application/zip"});
    try{startActivityForResult(pick,10);}catch(Exception ex){cb.onReceiveValue(null);pending=null;}
    return true;
   }
  });
  web.loadUrl(HOME);
 }
 private void notifyUser(String text){android.widget.Toast.makeText(this,text,android.widget.Toast.LENGTH_LONG).show();}
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);if(code==12){permissionResult();return;}
  if(code==11){
   if(result==RESULT_OK&&data!=null&&data.getData()!=null){
    try(OutputStream out=getContentResolver().openOutputStream(data.getData())){
     out.write(journal.toString().getBytes("UTF-8"));out.flush();notifyUser("Copia guardada.");
    }catch(Exception ex){notifyUser("No se pudo guardar la copia.");}
   }
   journal.setLength(0);return;
  }
  if(code!=10||pending==null)return;
  ArrayList<Uri> list=new ArrayList<>();
  if(result==RESULT_OK&&data!=null){
   if(data.getClipData()!=null){for(int i=0;i<data.getClipData().getItemCount();i++)list.add(data.getClipData().getItemAt(i).getUri());}
   else if(data.getData()!=null)list.add(data.getData());
  }
  list.removeIf(u->u==null||!"content".equals(u.getScheme()));
  pending.onReceiveValue(list.isEmpty()?null:list.toArray(new Uri[0]));pending=null;
 }
 @Override public void onBackPressed(){web.evaluateJavascript("!!(window.readerBack && window.readerBack())",result->{if(!"true".equals(result))finish();});}
 @Override protected void onDestroy(){scanner.destroy();web.destroy();super.onDestroy();}
}

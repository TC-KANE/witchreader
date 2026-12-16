package com.covenantdevs.witchreader;
import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.net.Uri;
import android.webkit.*;
import android.util.Base64;
import java.io.*;
import java.util.ArrayList;

public final class MainActivity extends Activity {
 private WebView web;
 private final StringBuilder journal=new StringBuilder();
 private ValueCallback<Uri[]> pending;
 private static final String HOME="https://appassets.androidplatform.net/WitchReader.html";
 // Only content hashes can be used as names. No paths or general filesystem access.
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
    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
    try{startActivityForResult(pick,10);}catch(Exception ex){cb.onReceiveValue(null);pending=null;}
    return true;
   }
  });
  web.loadUrl(HOME);
 }
 private void notifyUser(String text){android.widget.Toast.makeText(this,text,android.widget.Toast.LENGTH_LONG).show();}
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);if(code==11){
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
 @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}

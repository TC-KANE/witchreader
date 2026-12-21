package com.covenantdevs.witchreader;
import android.app.Activity;
import android.graphics.ImageDecoder;
import android.graphics.Bitmap;
import android.view.ActionMode;
import android.view.Menu;
import android.view.MenuItem;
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
 private boolean consumeResume(){
  boolean resume=getIntent().getBooleanExtra("resume",false);
  getIntent().removeExtra("resume");return resume;
 }
 @Override protected void onNewIntent(Intent intent){
  super.onNewIntent(intent);setIntent(intent);
  if(consumeResume())web.evaluateJavascript("window.resumeWitch?.()",null);
 }
 public static class YearProvider extends android.content.ContentProvider {
  public boolean onCreate(){return true;}
  public String getType(Uri uri){return "image/png";}
  private File resolve(Uri uri){
   String name=uri.getLastPathSegment();
   if(name==null||!name.matches("year-[a-f0-9-]{36}[.]png"))throw new IllegalArgumentException();
   return new File(getContext().getCacheDir(),name);
  }
  public android.os.ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
   if(!"r".equals(mode))throw new FileNotFoundException();
   return android.os.ParcelFileDescriptor.open(resolve(uri),android.os.ParcelFileDescriptor.MODE_READ_ONLY);
  }
  public android.database.Cursor query(Uri uri,String[] cols,String sel,String[] args,String order){
   File file=resolve(uri);
   if(cols==null)cols=new String[]{"_display_name","_size"};
   android.database.MatrixCursor cursor=new android.database.MatrixCursor(cols);
   android.database.MatrixCursor.RowBuilder row=cursor.newRow();
   for(String col:cols)row.add("_display_name".equals(col)?"Mi-lectura.png":"_size".equals(col)?Long.valueOf(file.length()):null);
   return cursor;
  }
  public int delete(Uri uri,String s,String[] args){return 0;}
  public int update(Uri uri,android.content.ContentValues v,String s,String[] args){return 0;}
  public Uri insert(Uri uri,android.content.ContentValues v){return null;}
 }
 private volatile boolean reading;
 public final class WitchDevice {
  @JavascriptInterface public void readingMode(boolean value){reading=value;}
  @JavascriptInterface public boolean pickAvatar(){
   if(android.os.Build.VERSION.SDK_INT<28)return false;
   runOnUiThread(()->{
    try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),702);}
    catch(Exception ex){web.evaluateJavascript("window.avatarReady?.(false)",null);}
   });
   return true;
  }
  @JavascriptInterface public boolean shareYear(String png,String text){
   try{
    if(png.length()>8000000||text.length()>1024)return false;
    File dir=getCacheDir();
    File[] stale=dir.listFiles((base,name)->name.startsWith("year-")&&name.endsWith(".png"));
    if(stale!=null)for(File f:stale)if(f.lastModified()<System.currentTimeMillis()-86400000L)f.delete();
    File image=new File(dir,"year-"+java.util.UUID.randomUUID()+".png");
    try(FileOutputStream out=new FileOutputStream(image)){out.write(Base64.decode(png,Base64.DEFAULT));}
    Uri uri=Uri.parse("content://"+getPackageName()+".year/"+image.getName());
    Intent send=new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM,uri).putExtra(Intent.EXTRA_TEXT,text);
    send.setClipData(android.content.ClipData.newUri(getContentResolver(),"Mi año de lectura",uri));
    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    runOnUiThread(()->{try{startActivity(Intent.createChooser(send,"Compartir mi año de lectura"));}catch(Exception e){notifyUser("No se pudo compartir.");}});
    return true;
   }catch(Exception e){return false;}
  }
  @JavascriptInterface public void readingWidget(String title,String detail,int progress){
   readingWidgetArtwork(title,detail,progress,"");
  }
  @JavascriptInterface public void readingWidgetArtwork(String title,String detail,int progress,String artwork){
   if(title==null)title=""; if(detail==null)detail="";
   progress=Math.max(0,Math.min(100,progress));
   if(title.isEmpty()||artwork==null||artwork.length()>150000)artwork="";
   android.content.Context ctx=MainActivity.this.getApplicationContext();
   android.appwidget.AppWidgetManager manager=android.appwidget.AppWidgetManager.getInstance(ctx);
   ctx.getSharedPreferences("reading",0).edit().putString("title",title).putString("detail",detail).putInt("percent",progress).putString("artwork",artwork).apply();
   for(ResumeWidget provider:new ResumeWidget[]{new ResumeWidget(),new ReadingCard()}){
    int[] ids=manager.getAppWidgetIds(new android.content.ComponentName(ctx,provider.getClass()));
    if(ids.length>0)provider.onUpdate(ctx,manager,ids);
   }
  }
  @JavascriptInterface public boolean resumeRequested(){return consumeResume();}
  @JavascriptInterface public void dictionary(String word){
   if(word==null||word.length()>80)return;
   final Uri url=Uri.parse("https://dle.rae.es/").buildUpon().appendPath(word).build();
   runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,url));}catch(Exception ignored){notifyUser("No hay navegador disponible.");}});
  }
  @JavascriptInterface public void updates(){
   runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/TC-KANE/witchreader/releases/latest")));}catch(Exception ignored){notifyUser("No hay navegador disponible.");}});
  }
  @JavascriptInterface public boolean canVerify(){return getSystemService(android.app.KeyguardManager.class).isDeviceSecure();}
  @JavascriptInterface public void verify(){
   runOnUiThread(()->{try{
    Intent prompt=getSystemService(android.app.KeyguardManager.class).createConfirmDeviceCredentialIntent("WitchReader","Desbloquear perfil");
    if(prompt!=null)startActivityForResult(prompt,701);
   }catch(Exception ignored){notifyUser("Usá el PIN de tu perfil.");}});
  }
 }
 public static class ReadingCard extends ResumeWidget {}
 public static class ResumeWidget extends android.appwidget.AppWidgetProvider {
  @Override public void onUpdate(android.content.Context ctx,android.appwidget.AppWidgetManager manager,int[] ids){
   android.widget.RemoteViews views=new android.widget.RemoteViews(ctx.getPackageName(),ctx.getResources().getIdentifier(this instanceof ReadingCard?"reading_widget":"resume_widget","layout",ctx.getPackageName()));
   Intent intent=new Intent(ctx,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP).putExtra("resume",true);
   views.setOnClickPendingIntent(android.R.id.text1,android.app.PendingIntent.getActivity(ctx,72,intent,android.app.PendingIntent.FLAG_IMMUTABLE|android.app.PendingIntent.FLAG_UPDATE_CURRENT));
   android.content.SharedPreferences prefs=ctx.getSharedPreferences("reading",0);
   String title=prefs.getString("title","");
   int progress=prefs.getInt("percent",0);
   views.setTextViewText(android.R.id.title,title.isEmpty()?"Seguir leyendo":title);
   int artId=ctx.getResources().getIdentifier("widget_art","id",ctx.getPackageName());
   views.setImageViewResource(artId,ctx.getResources().getIdentifier("open_book","drawable",ctx.getPackageName()));
   String artwork=prefs.getString("artwork","");
   if(!title.isEmpty()&&!artwork.isEmpty())try{
    byte[] bytes=android.util.Base64.decode(artwork,android.util.Base64.DEFAULT);
    android.graphics.Bitmap bitmap=android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length);
    if(bitmap!=null)views.setImageViewBitmap(artId,bitmap);
   }catch(Exception ignored){}
   views.setTextViewText(android.R.id.text2,"WitchReader");
   if(this instanceof ReadingCard){
    views.setTextViewText(android.R.id.summary,title.isEmpty()?"Abrir WitchReader":prefs.getString("detail","")+" · "+progress+"%");
    views.setProgressBar(android.R.id.progress,100,progress,false);
   }else if(!title.isEmpty())views.setTextViewText(android.R.id.text2,"WitchReader · "+progress+"%");
   manager.updateAppWidget(ids,views);
  }
 }

 private android.speech.tts.TextToSpeech engine;
 private boolean voiceReady;
 private volatile boolean useVolume;
 private String waiting;
 private void speakLocal(){
  if(waiting==null||!voiceReady)return;
  android.speech.tts.TextToSpeech speaker=engine;
  java.util.Set<android.speech.tts.Voice> voices=speaker.getVoices();
  android.speech.tts.Voice best=null;
  if(voices!=null)for(android.speech.tts.Voice voice:voices){
   if(!voice.getLocale().getLanguage().equals("es")||voice.isNetworkConnectionRequired()
      ||voice.getFeatures().contains(android.speech.tts.TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))continue;
   if(best==null||voice.getLocale().equals(java.util.Locale.getDefault()))best=voice;
  }
  String text=waiting;waiting=null;
  if(best==null||speaker.setVoice(best)<0){notifyUser("Instalá una voz local en español en los ajustes del teléfono.");return;}
  speaker.stop();
  for(int i=0;i<text.length();){
   int end=Math.min(i+1800,text.length()),space=text.lastIndexOf(' ',end);
   if(end<text.length()&&space>i)end=space;
   if(speaker.speak(text.substring(i,end),android.speech.tts.TextToSpeech.QUEUE_ADD,null,"wr"+i)<0){notifyUser("La voz no está disponible.");break;}
   i=end;
  }
 }
 public final class Comfort {
  @JavascriptInterface public void orient(int mode){
   runOnUiThread(()->setRequestedOrientation(mode==1?1:mode==2?0:-1));
  }
  @JavascriptInterface public void volume(boolean value){useVolume=value;}
  @JavascriptInterface public void read(String text){
   runOnUiThread(()->{
    waiting=null;
    if(engine!=null)engine.stop();
    if(text.isEmpty())return;
    waiting=text;
    if(engine!=null){speakLocal();return;}
    engine=new android.speech.tts.TextToSpeech(MainActivity.this,status->runOnUiThread(()->{
     if(engine==null)return;
     voiceReady=status==android.speech.tts.TextToSpeech.SUCCESS;
     if(voiceReady)speakLocal();
     else{engine.shutdown();engine=null;waiting=null;notifyUser("Revisá el motor de lectura en los ajustes del teléfono.");}
    }));
   });
  }
  @JavascriptInterface public void exportNotes(String text,String format){
   if(text.length()>10000000){runOnUiThread(()->notifyUser("El archivo es demasiado grande."));return;}
   runOnUiThread(()->{
    boolean doc=format.equals("docx");
    byte[] bytes;
    try{bytes=doc?Base64.decode(text,Base64.NO_WRAP):text.getBytes("UTF-8");}catch(Exception e){notifyUser("No se pudo preparar el archivo.");return;}
    notesFile=bytes;
    Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
     .setType(doc?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":"text/markdown")
     .putExtra(Intent.EXTRA_TITLE,doc?"Cuaderno.docx":"Cuaderno.md");
    try{startActivityForResult(save,48);}catch(Exception ex){notesFile=null;notifyUser("No se pudo abrir el selector.");}
   });
  }
 }
 private byte[] notesFile;
 @Override public boolean dispatchKeyEvent(android.view.KeyEvent event){
  int key=event.getKeyCode();
  if(useVolume&&(key==24||key==25)){
   if(event.getAction()==0&&event.getRepeatCount()==0)web.evaluateJavascript("window.wrTurn?.("+(key==25?1:-1)+")",null);
   return true;
  }
  return super.dispatchKeyEvent(event);
 }
 @Override protected void onPause(){waiting=null;if(engine!=null)engine.stop();super.onPause();}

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
  super.onCreate(state);web=new WebView(this){
   @Override public ActionMode startActionMode(ActionMode.Callback original){return startActionMode(original,ActionMode.TYPE_FLOATING);}
   @Override public ActionMode startActionMode(ActionMode.Callback original,int type){
    if(!reading||getHitTestResult().getType()==WebView.HitTestResult.EDIT_TEXT_TYPE)return super.startActionMode(original,type);
    // Keep Chromium's selection handles and lifecycle while suppressing the system toolbar.
    return super.startActionMode(new ActionMode.Callback2(){
     public boolean onCreateActionMode(ActionMode mode,Menu menu){
      boolean ok=original.onCreateActionMode(mode,menu);menu.clear();return ok;
     }
     public boolean onPrepareActionMode(ActionMode mode,Menu menu){
      original.onPrepareActionMode(mode,menu);menu.clear();return true;
     }
     public boolean onActionItemClicked(ActionMode mode,MenuItem item){return false;}
     public void onDestroyActionMode(ActionMode mode){original.onDestroyActionMode(mode);}
     public void onGetContentRect(ActionMode mode,android.view.View view,android.graphics.Rect out){
      if(original instanceof ActionMode.Callback2)((ActionMode.Callback2)original).onGetContentRect(mode,view,out);
      else super.onGetContentRect(mode,view,out);
     }
    },type);
   }
  };
  web.setBackgroundColor(0xff0a0908);
  web.setOnApplyWindowInsetsListener((v,insets)->{
   v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
   return insets.consumeSystemWindowInsets();
  });
  setContentView(web);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);
  s.setCacheMode(WebSettings.LOAD_NO_CACHE);
  web.addJavascriptInterface(new Comfort(),"ReaderComfort");
  web.addJavascriptInterface(new DeviceBooks(),"DeviceBooks");
  web.addJavascriptInterface(new WitchDevice(),"WitchDevice");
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
     pick.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/pdf","application/epub+zip","text/plain","application/x-fictionbook+xml","application/xml","text/xml","application/x-mobipocket-ebook","application/octet-stream","application/zip"});
    try{startActivityForResult(pick,10);}catch(Exception ex){cb.onReceiveValue(null);pending=null;}
    return true;
   }
  });
  web.loadUrl(HOME);
 }
 private void notifyUser(String text){android.widget.Toast.makeText(this,text,android.widget.Toast.LENGTH_LONG).show();}
 @Override protected void onActivityResult(int code,int result,Intent data){
  super.onActivityResult(code,result,data);
  if(code==702){
   Uri photo=result==RESULT_OK&&data!=null?data.getData():null;
   if(photo==null||!"content".equals(photo.getScheme())){web.evaluateJavascript("window.avatarReady?.(null)",null);return;}
   new Thread(()->{
    String value="false";
    try{
     Bitmap bitmap=ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(),photo),(decoder,info,src)->{
      int w=info.getSize().getWidth(),h=info.getSize().getHeight();
      int sample=Math.max(1,Math.max(w,h)/2048);
      decoder.setTargetSampleSize(sample);decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
     });
     ByteArrayOutputStream bytes=new ByteArrayOutputStream();
     Bitmap thumb=android.media.ThumbnailUtils.extractThumbnail(bitmap,320,320);
     thumb.compress(Bitmap.CompressFormat.PNG,100,bytes);
     value="'data:image/png;base64,"+Base64.encodeToString(bytes.toByteArray(),Base64.NO_WRAP)+"'";
    }catch(Exception | OutOfMemoryError ignored){}
    String js="window.avatarReady?.("+value+")";
    runOnUiThread(()->web.evaluateJavascript(js,null));
   }).start();return;
  }
  if(code==701){if(result==RESULT_OK)web.evaluateJavascript("window.witchUnlock?.()",null);return;}
  if(code==12){permissionResult();return;}
  if(code==48){
   if(result==RESULT_OK&&data!=null&&data.getData()!=null&&notesFile!=null){
    try(OutputStream out=getContentResolver().openOutputStream(data.getData())){
     out.write(notesFile);notifyUser("Cuaderno guardado.");
    }catch(Exception ex){notifyUser("No se pudo guardar el cuaderno.");}
   }
   notesFile=null;return;
  }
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
 @Override protected void onDestroy(){if(engine!=null){engine.shutdown();engine=null;}scanner.destroy();web.destroy();super.onDestroy();}
}

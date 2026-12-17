package com.covenantdevs.witchreader;

import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import java.nio.file.Files;

// No index on disk. Reads are allowed only for items found during this session.
final class BookScan {
 private static final long LIMIT=128L*1024*1024;
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private final ArrayList<Entry> rows=new ArrayList<>();
 private volatile int generation;
 private volatile boolean stopped=true;
 private boolean done;
 private int skipped;
 private InputStream source;
 private static final class Entry {
  final File file;
  final long size;
  Entry(File f){file=f;size=f.length();}
 }
 synchronized int start(Set<File> roots){
  reset();
  int id=++generation;
  stopped=false;done=false;skipped=0;
  worker.execute(()->walk(id,roots));
  return id;
 }
 private void walk(int id,Set<File> roots){
  ArrayDeque<File> queue=new ArrayDeque<>(roots);
  HashSet<String> seen=new HashSet<>();
  try{
   while(!queue.isEmpty()&&generation==id&&!stopped){
    File dir=queue.removeFirst();
    try{
     if(!seen.add(dir.getCanonicalPath()))continue;
     File[] entries=dir.listFiles();
     if(entries==null){skip(id);continue;}
     for(File f:entries){
      if(generation!=id||stopped)return;
      String name=f.getName(),lower=name.toLowerCase(Locale.ROOT);
      if(name.startsWith(".")||Files.isSymbolicLink(f.toPath()))continue;
      if(f.isDirectory()){
       if(dir.getName().equalsIgnoreCase("Android")&&(lower.equals("data")||lower.equals("obb")))continue;
       queue.addLast(f);
      }else if((lower.endsWith(".pdf")||lower.endsWith(".epub")||lower.endsWith(".mobi")||lower.endsWith(".txt")||lower.endsWith(".fb2"))&&f.isFile()&&f.canRead()){
       Entry row=new Entry(f);
       synchronized(this){if(generation!=id||stopped)return;rows.add(row);}
      }
     }
    }catch(IOException|SecurityException e){skip(id);}
   }
  }finally{synchronized(this){if(generation==id)done=true;}}
 }
 private synchronized void skip(int id){if(generation==id)skipped++;}
 synchronized String page(int id,int offset){
  if(id!=generation||offset<0||offset>rows.size())return "";
  try{
   JSONArray items=new JSONArray();
   int end=offset+Math.min(120,rows.size()-offset);
   for(int i=offset;i<end;i++){
    Entry row=rows.get(i);
    items.put(new JSONObject().put("index",i).put("name",row.file.getName())
     .put("folder",row.file.getParent()).put("size",row.size));
   }
   return new JSONObject().put("items",items).put("done",done&&end==rows.size()).put("skipped",skipped).toString();
  }catch(Exception e){return "";}
 }
 synchronized boolean open(int id,int index){
  if(id!=generation||index<0||index>=rows.size())return false;
  close(id);
  Entry row=rows.get(index);
  try{
   if(row.size<=0||row.size>LIMIT||row.file.length()!=row.size||!row.file.isFile()||
     Files.isSymbolicLink(row.file.toPath())||!row.file.getCanonicalFile().equals(row.file))return false;
   source=new BufferedInputStream(new FileInputStream(row.file));return true;
  }catch(Exception e){return false;}
 }
 synchronized String read(int id){
  if(id!=generation||source==null)return "";
  try{
   byte[] buf=new byte[196608];
   int n=source.read(buf);
   return n>0?Base64.encodeToString(buf,0,n,Base64.NO_WRAP):"";
  }catch(IOException e){return "";}
 }
 synchronized void close(int id){
  if(id!=generation)return;
  if(source!=null)try{source.close();}catch(IOException ignored){}
  source=null;
 }
 private void reset(){stopped=true;close(generation);rows.clear();}
 synchronized void stop(int id){if(id==generation){stopped=true;done=true;}}
 synchronized void clear(int id){if(id==generation){reset();generation++;}}
 synchronized void destroy(){reset();generation++;worker.shutdownNow();}
}

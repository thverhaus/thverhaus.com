package is.hafid.mtv;
import org.json.*;
import java.util.*;
import java.io.*;
import java.net.*;

/** Read-only public playlist sync. No account, cookies, API credentials or media downloads. */
public final class PlaylistSync {
 public static final String ID="PLAFQxTkgK0Pg";
 public static final String URL="https://www.youtube.com/playlist?list="+ID;
 private static final String UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
 public static final class Page {
  public final LinkedHashMap<String,JSONObject> videos=new LinkedHashMap<String,JSONObject>();
  public String continuation;
 }
 static boolean valid(String id){return id!=null&&id.matches("[A-Za-z0-9_-]{11}");}
 static String text(JSONObject obj){if(obj==null)return "";String s=obj.optString("content",obj.optString("simpleText",""));if(s.length()>0)return s;JSONArray runs=obj.optJSONArray("runs");StringBuilder b=new StringBuilder();if(runs!=null)for(int i=0;i<runs.length();i++)b.append(runs.optJSONObject(i)==null?"":runs.optJSONObject(i).optString("text"));return b.toString();}
 static JSONObject child(JSONObject o,String k){return o==null?null:o.optJSONObject(k);}
 static JSONObject entry(String id,String title,String author)throws JSONException {JSONObject v=new JSONObject();v.put("id",id);v.put("label",title.length()>0?title:"Myndband");v.put("artist","");v.put("song",title);v.put("uploader",author);v.put("source","https://www.youtube.com/watch?v="+id);return v;}
 public static void walk(Object value,Page page)throws JSONException {
  if(value instanceof JSONArray){JSONArray a=(JSONArray)value;for(int i=0;i<a.length();i++)walk(a.get(i),page);return;}
  if(!(value instanceof JSONObject))return;JSONObject o=(JSONObject)value;
  JSONObject old=o.optJSONObject("playlistVideoRenderer");
  if(old!=null){String id=old.optString("videoId");if(valid(id))page.videos.put(id,entry(id,text(old.optJSONObject("title")),text(old.optJSONObject("shortBylineText"))));return;}
  JSONObject modern=o.optJSONObject("lockupViewModel");
  if(modern!=null&&"LOCKUP_CONTENT_TYPE_VIDEO".equals(modern.optString("contentType"))){String id=modern.optString("contentId");if(valid(id)){JSONObject m=child(child(modern,"metadata"),"lockupMetadataViewModel");page.videos.put(id,entry(id,text(child(m,"title")),""));}return;}
  JSONObject command=o.optJSONObject("continuationCommand");if(command!=null&&command.has("token"))page.continuation=command.getString("token");
  Iterator<String> keys=o.keys();while(keys.hasNext())walk(o.get(keys.next()),page);
 }
 public static Object literal(String html,String marker)throws JSONException,IOException {String pattern=java.util.regex.Pattern.quote(marker);if(marker.equals("var ytInitialData = "))pattern="(?:var\\s+ytInitialData\\s*=|window\\[\"ytInitialData\"\\]\\s*=)\\s*";java.util.regex.Matcher m=java.util.regex.Pattern.compile(pattern).matcher(html);if(!m.find())throw new IOException("YouTube page format changed: "+marker);return new JSONTokener(html.substring(m.end())).nextValue();}
 public static Page firstPage(String html)throws Exception {JSONObject initial=(JSONObject)literal(html,"var ytInitialData = ");JSONObject contents=initial.optJSONObject("contents");if(contents==null)throw new IOException("Playlist not accessible");JSONObject browse=contents.optJSONObject("twoColumnBrowseResultsRenderer");if(browse==null)browse=contents.optJSONObject("singleColumnBrowseResultsRenderer");if(browse==null)throw new IOException("Unknown playlist layout");JSONArray tabs=browse.optJSONArray("tabs");if(tabs==null||tabs.length()==0)throw new IOException("Playlist tab missing");JSONObject content=child(child(tabs.getJSONObject(0),"tabRenderer"),"content");if(content==null)throw new IOException("Playlist content missing");JSONObject sections=content.optJSONObject("sectionListRenderer");Object primary=content;if(sections!=null){JSONArray rows=sections.optJSONArray("contents");if(rows==null||rows.length()==0)throw new IOException("Playlist rows missing");primary=rows.get(0);}Page p=new Page();walk(primary,p);if(p.videos.isEmpty())throw new IOException("No playlist videos parsed");return p;}
 public static Page nextPage(JSONObject response)throws Exception {Page p=new Page();Object items=response.opt("onResponseReceivedActions");if(items==null)items=response.opt("onResponseReceivedEndpoints");if(items==null)throw new IOException("Unknown playlist continuation response");walk(items,p);if(p.videos.isEmpty())throw new IOException("Empty continuation; retain previous catalogue");return p;}
 static String request(String url,String post)throws Exception {
  HttpURLConnection c=(HttpURLConnection)new java.net.URL(url).openConnection();try{c.setConnectTimeout(12000);c.setReadTimeout(15000);c.setRequestProperty("User-Agent",UA);c.setRequestProperty("Accept-Language","en-US,en;q=0.9");c.setRequestProperty("Accept-Encoding","gzip");c.setRequestProperty("Referer",URL);
   if(post!=null){c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");OutputStream out=c.getOutputStream();out.write(post.getBytes("UTF-8"));out.close();}
   if(c.getResponseCode()!=200)throw new IOException("YouTube HTTP "+c.getResponseCode());InputStream in=c.getInputStream();if("gzip".equalsIgnoreCase(c.getContentEncoding()))in=new java.util.zip.GZIPInputStream(in);ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[16384];int n;while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>10000000)throw new IOException("Oversized playlist page");}in.close();return out.toString("UTF-8");
  }finally{c.disconnect();}
 }
 public static JSONArray fetch()throws Exception {return fetch(ID);}
 public static JSONArray fetch(String playlistId)throws Exception {
  if(playlistId==null||!playlistId.matches("[A-Za-z0-9_-]{10,128}"))throw new IOException("Invalid playlist ID");
  String html=request("https://www.youtube.com/playlist?list="+playlistId,null);Page page=firstPage(html);LinkedHashMap<String,JSONObject> videos=new LinkedHashMap<String,JSONObject>(page.videos);
  String token=page.continuation;Set<String> seen=new HashSet<String>();
  String key=(String)literal(html,"\"INNERTUBE_API_KEY\":");String version=(String)literal(html,"\"INNERTUBE_CLIENT_VERSION\":");
  JSONObject client=new JSONObject();client.put("clientName","WEB");client.put("clientVersion",version);client.put("hl","en");client.put("gl","IS");JSONObject context=new JSONObject().put("client",client);
  int pages=0;while(token!=null&&token.length()>0){if(++pages>60||!seen.add(token)||videos.size()>5000)throw new IOException("Incomplete or repeating playlist pagination");JSONObject body=new JSONObject().put("context",context).put("continuation",token);page=nextPage(new JSONObject(request("https://www.youtube.com/youtubei/v1/browse?key="+URLEncoder.encode(key,"UTF-8"),body.toString())));videos.putAll(page.videos);token=page.continuation;}
  JSONArray result=new JSONArray();for(JSONObject v:videos.values())result.put(v);if(result.length()==0)throw new IOException("Empty playlist");return result;
 }
 public static void main(String[] args)throws Exception {JSONArray a=args.length>0?fetch(args[0]):fetch();System.out.println(a.toString());}
}

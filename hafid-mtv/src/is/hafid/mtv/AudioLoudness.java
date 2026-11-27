package is.hafid.mtv;
import org.json.*;import java.io.*;import java.util.regex.*;
/** Public per-video loudness metadata; no audio capture or media downloads. */
public final class AudioLoudness {
 public static JSONObject parse(String html,String expectedId)throws Exception {
  Matcher m=Pattern.compile("(?:var\\s+ytInitialPlayerResponse\\s*=|window\\[\"ytInitialPlayerResponse\"\\]\\s*=)\\s*").matcher(html);
  if(!m.find())throw new IOException("YouTube loudness response unavailable");
  JSONObject response=(JSONObject)new JSONTokener(html.substring(m.end())).nextValue();
  JSONObject detail=response.optJSONObject("videoDetails");if(detail==null||!expectedId.equals(detail.optString("videoId")))throw new IOException("Video identity mismatch");
  JSONObject playback=response.optJSONObject("playabilityStatus");if(playback==null||!"OK".equals(playback.optString("status")))throw new IOException("Video is not publicly playable");
  JSONObject config=response.optJSONObject("playerConfig");JSONObject audio=config==null?null:config.optJSONObject("audioConfig");
  if(audio==null||!audio.has("loudnessDb"))throw new IOException("No measured loudness");
  double db=audio.optDouble("loudnessDb",Double.NaN);if(Double.isNaN(db)||Double.isInfinite(db)||db< -60||db>30)throw new IOException("Invalid loudness");
  JSONObject normalization=audio.optJSONObject("loudnessNormalizationConfig");boolean stateful=normalization!=null&&normalization.optBoolean("applyStatefulNormalization",false);
  double target=audio.optDouble("loudnessTargetLkfs",Double.NaN);boolean supported=!stateful&&audio.optBoolean("enablePerFormatLoudness",false)&&!Double.isNaN(target)&&Math.abs(target+14)<0.1;
  JSONObject out=new JSONObject().put("id",expectedId).put("title",detail.optString("title")).put("loudnessDb",db).put("supported",supported).put("stateful",stateful).put("perFormat",audio.optBoolean("enablePerFormatLoudness",false)).put("checkedAt",System.currentTimeMillis());
  if(audio.has("loudnessTargetLkfs"))out.put("targetLkfs",audio.get("loudnessTargetLkfs"));
  return out;
 }
 public static JSONObject fetch(String id)throws Exception {if(!PlaylistSync.valid(id))throw new IOException("Invalid video ID");return parse(PlaylistSync.request("https://www.youtube.com/watch?v="+id,null),id);}
}

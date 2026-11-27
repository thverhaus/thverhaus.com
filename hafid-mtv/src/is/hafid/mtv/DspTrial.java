package is.hafid.mtv;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.webkit.*;
import android.view.View;
import androidx.webkit.*;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

/** Opt-in trial session belongs to the user, not the current iframe or dialog. */
public final class DspTrial {
    private final MainActivity activity;
    private final DspSession session=new DspSession();
    private boolean available,closed,resetting,active,failed;
    
    private JavaScriptReplyProxy proxy;
    private AlertDialog dialog;
    private String frameId="",track="{}",status="Prófið er slökkt.",latest="{}";
    private final ExecutorService writer=Executors.newSingleThreadExecutor();
    private static final Set<String> HOSTS=new HashSet<String>(Arrays.asList("www.youtube.com","youtube.com","www.youtube-nocookie.com","youtube-nocookie.com"));
    public DspTrial(MainActivity a){activity=a;}
    public static File file(Context c){return new File(c.getFilesDir(),"temporary-dsp-trial.jsonl");}
    public static byte[] reportBytes(Context c)throws IOException{return DspReportFile.read(file(c));}
    private void log(final String data){
        if(closed||session.id().length()==0)return;
        final String sessionId=session.id(),player=track;final long recordedAt=System.currentTimeMillis();
        writer.execute(new Runnable(){public void run(){try{
            JSONObject row=new JSONObject(data).put("wallTimeMs",recordedAt).put("sessionId",sessionId).put("player",new JSONObject(player));
            DspReportFile.append(file(activity),row.toString());
        }catch(Exception e){android.util.Log.w("HafidDsp","Trial report unavailable",e);}}});
    }
    public boolean isRequested(){return session.requested();}
    public boolean isActive(){return session.requested()&&active;}
    public boolean isWaiting(){return available&&session.requested()&&!active&&!failed;}
    public String buttonLabel(){return !available?"Compressor: óstutt":!session.requested()?"Compressor: slökkt":active?"Compressor: kveikt":failed?"Compressor: óvirkur":"Compressor: bíð…";}
    public void toggle(){
        if(session.requested()){stop("manual");return;}
        if(!available){menu();return;}
        if(resetting){android.widget.Toast.makeText(activity,"Bíð eftir spilaranum…",android.widget.Toast.LENGTH_SHORT).show();return;}
        if(!activity.audioEnabled){android.widget.Toast.makeText(activity,"Kveiktu á hljóðjöfnun fyrst.",android.widget.Toast.LENGTH_SHORT).show();return;}
        start();
    }
    private void start(){
        session.start();active=false;failed=false;
        log("{\"type\":\"dsp-session\",\"appVersion\":\"0.27\",\"engine\":\"builtin-compressor\",\"ratio\":1.3,\"thresholdDbfs\":-30.04119982655925,\"limiter\":false}");
        status="Bíð eftir spilun…";refresh();command(true);
    }
    public void track(JSONObject info){
        String id=info.optString("videoId");if(!PlaylistSync.valid(id))return;
        track=info.toString();boolean changed=session.track(id);
        if(changed&&session.requested()){
            active=false;failed=false;refresh();log("{\"type\":\"dsp-track\"}");
            if(!resetting)command(true);
        }
    }
    public void install(){
        try{
            if(!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)||!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){status="Vefspilarinn styður ekki þetta próf.";refresh();return;}
            Set<String> origins=new HashSet<String>();for(String host:HOSTS)origins.add("https://"+host);
            WebViewCompat.addWebMessageListener(activity.web,"HafidDspBridge",origins,new WebViewCompat.WebMessageListener(){
                public void onPostMessage(WebView view,WebMessageCompat message,Uri origin,boolean main,JavaScriptReplyProxy reply){
                    if(closed||main||!"https".equals(origin.getScheme())||!HOSTS.contains(origin.getHost())||(origin.getPort()!=-1&&origin.getPort()!=443))return;
                    try{
                        String data=message.getData();if(data==null||data.length()>8000)return;
                        JSONObject row=new JSONObject(data);String s=row.optString("state");
                        if(!"dsp".equals(row.optString("type"))||!row.optString("path").startsWith("/embed/")||!Arrays.asList("hello","off","waiting","running","failed","reattach").contains(s))return;
                        if("hello".equals(s)){
                            frameId=row.optString("frameId");proxy=reply;resetting=false;active=false;
                            if(session.shouldProcess())command(true);
                            refresh();return;
                        }
                        if(!frameId.equals(row.optString("frameId")))return;
                        active=session.requested()&&row.optBoolean("processing")&&!"failed".equals(s)&&!"off".equals(s)&&!"reattach".equals(s);failed="failed".equals(s);
                        proxy=reply;latest=data;status=row.optString("detail","Prófið er slökkt.");
                        JSONObject metrics=row.optJSONObject("metrics");
                        if(metrics!=null&&"running".equals(s))status+="\nÞjöppun: "+String.format(Locale.US,"%.1f dB",metrics.optDouble("compressorReductionDb"));
                        log(data);
                        // A failed song is bypassed; user intent stays ON for the next song.
                        if("failed".equals(s)&&session.requested()){session.failCurrent();status+="\nPrófunarlotan helst í gangi fyrir næsta lag.";}
                        if(row.optBoolean("reload")&&!resetting){resetting=true;restorePlayer();}
                        refresh();
                    }catch(Exception e){android.util.Log.w("HafidDsp","Invalid frame status",e);}
                }
            });
            WebViewCompat.addDocumentStartJavaScript(activity.web,activity.asset("dsp-builtin.js")+"\n"+activity.asset("dsp-frame.js"),origins);available=true;refresh();
        }catch(Throwable e){status="Ekki tókst að undirbúa prófið.";android.util.Log.w("HafidDsp",status,e);refresh();}
    }
    private void command(boolean on){
        if(proxy==null)return;
        try{JSONObject cmd=new JSONObject().put("enabled",on).put("trackId",new JSONObject(track).optString("videoId"));proxy.postMessage(cmd.toString());}
        catch(Exception e){status=session.requested()?"Prófunarlotan er í gangi — bíð eftir spilaranum…":"Prófið er slökkt.";refresh();}
    }
    private void restorePlayer(){
        activity.web.evaluateJavascript("(function(){return !!(window.hafidResetAfterDsp&&window.hafidResetAfterDsp());})()",new ValueCallback<String>(){public void onReceiveValue(String result){if(!closed&&!"true".equals(result))activity.web.reload();}});
    }
    private String body(){return status+"\n\nÞú getur farið til baka og skipt um lög. Prófið heldur áfram þar til þú velur Stöðva próf. Allar prófanir safnast í sömu skýrslu. Innbyggður mildur compressor; engin sérstök toppvörn í þessu prófi.";}
    private void refresh(){
        activity.updateAudioButton();
        if(dialog!=null&&dialog.isShowing()){
            dialog.setMessage(body());dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(available&&(session.requested()||!resetting));
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setText(session.requested()?"Stöðva próf":"Hefja próf");
        }
    }
    private void stop(String reason){session.stop();active=false;failed=false;log("{\"type\":\"dsp-stop\",\"reason\":"+JSONObject.quote(reason)+"}");status="Prófið er slökkt. Niðurstöðurnar eru varðveittar.";command(false);refresh();}
    public void menu(){
        dialog=new AlertDialog.Builder(activity).setTitle("Compressor — próf").setMessage(body()).setPositiveButton(session.requested()?"Stöðva próf":"Hefja próf",null)
            .setNeutralButton("Sækja skýrslu",new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int which){if(activity.diagnostic==null)activity.diagnostic=new DiagnosticUi(activity);activity.diagnostic.shareDsp();}})
            .setNegativeButton("Til baka",null).create();dialog.show();refresh();
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(new View.OnClickListener(){public void onClick(View v){
            if(session.requested()){stop("manual");return;}
            if(!activity.audioEnabled){status="Kveiktu á hljóðjöfnun áður en prófið er ræst.";refresh();return;}
            start();
        }});
    }
    public void normalizationChanged(boolean on){if(!on&&session.requested())stop("normalization disabled");}
    public JSONObject info(){try{return new JSONObject(latest).put("requested",session.requested()).put("sessionId",session.id()).put("engine","builtin-compressor");}catch(Exception e){return new JSONObject();}}
    public void close(){if(session.requested())stop("app closed");closed=true;writer.shutdown();if(dialog!=null)dialog.dismiss();}
}

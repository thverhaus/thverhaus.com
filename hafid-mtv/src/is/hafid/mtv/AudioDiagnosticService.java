package is.hafid.mtv;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.media.*;
import android.media.projection.*;
import android.os.*;
import org.json.*;
import java.io.*;

/** Temporary, explicitly started API34+ diagnostic. Never adjusts playback.
 * Only PCM statistics are retained; no raw audio, microphone, video or uploads. */
public final class AudioDiagnosticService extends Service {
    public static volatile boolean running=false;
    public static volatile String state="Slökkt", snapshot="{}";
    public static volatile long snapshotAt;
    private volatile boolean keepGoing;
    private volatile AudioRecord recorder;
    private MediaProjection projection;
    private Thread worker;
    private static final Object FILE_LOCK=new Object();
    public static File report(Context c){return new File(c.getFilesDir(),"temporary-audio-diagnostic.jsonl");}
    public static byte[] reportBytes(Context c)throws IOException{
        synchronized(FILE_LOCK){try(InputStream in=new FileInputStream(report(c));ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);return out.toByteArray();
        }}
    }
    private void write(JSONObject row,boolean reset)throws Exception{
        row.put("wallTimeMs",System.currentTimeMillis()).put("elapsedMs",SystemClock.elapsedRealtime());
        synchronized(FILE_LOCK){try(FileOutputStream out=new FileOutputStream(report(this),!reset)){out.write((row.toString()+"\n").getBytes("UTF-8"));}}
    }
    private static Object number(double n){return Double.isNaN(n)||Double.isInfinite(n)?JSONObject.NULL:Double.valueOf(n);}
    public IBinder onBind(Intent i){return null;}
    public int onStartCommand(Intent intent,int flags,int id){
        if(Build.VERSION.SDK_INT<34||intent==null){stopSelf();return START_NOT_STICKY;}
        if(running)return START_NOT_STICKY;
        try{
            NotificationManager nm=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
            nm.createNotificationChannel(new NotificationChannel("audio-diagnostic","Tímabundin hljóðgreining",NotificationManager.IMPORTANCE_LOW));
            PendingIntent open=PendingIntent.getActivity(this,90,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            Notification n=new Notification.Builder(this,"audio-diagnostic").setSmallIcon(android.R.drawable.ic_menu_info_details).setContentTitle("Hafið — hljóðgreining í gangi").setContentText("Stöðva má prófið undir Jafna hljóð. Hámark 30 mínútur.").setContentIntent(open).setOngoing(true).build();
            startForeground(901,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            MediaProjectionManager pm=(MediaProjectionManager)getSystemService(MEDIA_PROJECTION_SERVICE);
            projection=pm.getMediaProjection(Activity.RESULT_OK,(Intent)intent.getParcelableExtra("consent"));
            if(projection==null)throw new IOException("No projection token");
            projection.registerCallback(new MediaProjection.Callback(){public void onStop(){requestStop();stopSelf();}},new Handler(getMainLooper()));
            running=true;keepGoing=true;state="Ræsi mælingu…";
            worker=new Thread(new Runnable(){public void run(){capture();}},"HafidTemporaryAudioDiagnostic");worker.start();
        }catch(Exception e){state="Ekki tókst að ræsa hljóðmælingu: "+e.getClass().getSimpleName();running=false;stopSelf();}
        return START_NOT_STICKY;
    }
    private void capture(){
        try{
            write(new JSONObject().put("type","session").put("schema",1).put("appVersion",getPackageManager().getPackageInfo(getPackageName(),0).versionName)
                .put("android",Build.VERSION.SDK_INT).put("device",Build.MANUFACTURER+" "+Build.MODEL).put("sampleRate",48000).put("channels",2)
                .put("scope","Own UID media/game/unknown playback only; no microphone or raw samples saved")
                .put("limits","Track metadata polled every 2.5s; boundaries approximate. Null LUFS means insufficient or silent data. Sample peak is not true peak. Measured captured stream, not analog output."),true);
            AudioPlaybackCaptureConfiguration config=new AudioPlaybackCaptureConfiguration.Builder(projection).addMatchingUid(android.os.Process.myUid())
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).build();
            int min=AudioRecord.getMinBufferSize(48000,AudioFormat.CHANNEL_IN_STEREO,AudioFormat.ENCODING_PCM_16BIT);
            if(min<=0)throw new IOException("Unsupported stereo 48kHz recording");
            recorder=new AudioRecord.Builder().setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(48000).setChannelMask(AudioFormat.CHANNEL_IN_STEREO).build())
                .setAudioPlaybackCaptureConfig(config).setBufferSizeInBytes(Math.max(min,19200)).build();
            if(recorder.getState()!=AudioRecord.STATE_INITIALIZED)throw new IOException("AudioRecord initialization failed");
            if(!keepGoing)return;
            recorder.startRecording();
            if(recorder.getRecordingState()!=AudioRecord.RECORDSTATE_RECORDING)throw new IOException("AudioRecord did not start");
            short[] pcm=new short[9600];LoudnessMeter meter=new LoudnessMeter();String key="";
            long start=SystemClock.elapsedRealtime(),last=start;boolean signal=false;
            AudioManager am=(AudioManager)getSystemService(AUDIO_SERVICE);
            while(keepGoing&&SystemClock.elapsedRealtime()-start<1800000){
                int count=recorder.read(pcm,0,pcm.length,AudioRecord.READ_BLOCKING);
                if(count<0){if(keepGoing)throw new IOException("AudioRecord read "+count);break;}
                if(count==0)continue;
                JSONObject info=new JSONObject(snapshot);long age=SystemClock.elapsedRealtime()-snapshotAt;
                String next=info.optString("id")+":"+info.optBoolean("enabled")+":"+(age>6000);
                if(!key.equals(next)){meter=new LoudnessMeter();key=next;write(new JSONObject().put("type","segment").put("player",info).put("metadataAgeMs",age),false);}
                meter.add(pcm,count);signal|=meter.nonzeroFrames()>0;
                long now=SystemClock.elapsedRealtime();
                if(now-last>=1000){last=now;
                    write(new JSONObject().put("type","measurement").put("player",info).put("metadataAgeMs",age).put("metadataStale",age>6000)
                        .put("segmentSeconds",meter.seconds()).put("integratedLufs",number(meter.integrated())).put("momentaryLufs",number(meter.momentary()))
                        .put("samplePeakDbfs",number(meter.peakDb())).put("rmsDbfs",number(meter.rmsDb())).put("nonzeroFrames",meter.nonzeroFrames())
                        .put("systemVolume",am.getStreamVolume(AudioManager.STREAM_MUSIC)).put("systemVolumeMax",am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)),false);
                    state=signal?"Hljóðstraumur næst — mæling í gangi":"Ekkert mælanlegt hljóð enn — spilarinn gæti lokað fyrir aðgang";
                }
            }
            write(new JSONObject().put("type","end").put("capturedNonzeroAudio",signal).put("reason",keepGoing?"30 minute limit":"stopped"),false);
            state=signal?"Mæling stöðvuð — skýrsla tilbúin":"Mæling stöðvuð — enginn hljóðstraumur staðfestur";
        }catch(Exception e){state="Mæling mistókst: "+e.getClass().getSimpleName();try{write(new JSONObject().put("type","error").put("error",e.toString()),false);}catch(Exception ignored){}}
        finally{
            keepGoing=false;AudioRecord r=recorder;recorder=null;
            if(r!=null){try{r.stop();}catch(Exception ignored){}r.release();}
            MediaProjection p=projection;projection=null;if(p!=null)p.stop();
            running=false;stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();
        }
    }
    private void requestStop(){keepGoing=false;AudioRecord r=recorder;if(r!=null)try{r.stop();}catch(Exception ignored){}}
    public void onDestroy(){requestStop();super.onDestroy();}
}

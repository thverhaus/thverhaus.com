package is.hafid.mtv;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.projection.*;
import android.os.*;
import java.io.*;
import java.net.*;
import java.security.SecureRandom;
import java.util.*;

/** Temporary API34+ UI; no work is scheduled unless explicitly selected. */
public final class DiagnosticUi {
    private static final int AUDIO_PERMISSION=6150,PROJECTION=6151;
    private final MainActivity activity;
    private volatile ServerSocket server;
    private volatile boolean closed;
    public DiagnosticUi(MainActivity a){activity=a;}
    private void message(String title,String text){if(!closed&&!activity.isFinishing())new AlertDialog.Builder(activity).setTitle(title).setMessage(text).setPositiveButton("Loka",null).show();}
    public void menu(){
        final boolean running=AudioDiagnosticService.running;
        new AlertDialog.Builder(activity).setTitle("Tímabundin hljóðgreining").setMessage(AudioDiagnosticService.state)
            .setPositiveButton(running?"Stöðva mælingu":"Hefja mælingu",new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){
                if(running){activity.stopService(new Intent(activity,AudioDiagnosticService.class));message("Hljóðgreining","Stöðva mælingu. Skýrslan er aðgengileg undir Prófanir.");}
                else new AlertDialog.Builder(activity).setTitle("Hefja tímabundna mælingu?").setMessage("Mælir aðeins spilunarhljóð appsins og skráir lög, styrk og jöfnun. Tekur ekki upp hljóðnema, mynd eða lög. Stöðvast eftir mest 30 mínútur. Ný mæling kemur í stað fyrri skýrslu. Android biður um leyfi.")
                    .setPositiveButton("Hefja",new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){begin();}}).setNegativeButton("Hætta við",null).show();
            }})
            .setNeutralButton("Sækja skýrslu",new DialogInterface.OnClickListener(){public void onClick(DialogInterface d,int w){share(false);}})
            .setNegativeButton("Loka",null).show();
    }
    private void begin(){
        if(Build.VERSION.SDK_INT<34)return;
        if(activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){activity.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},AUDIO_PERMISSION);return;}
        try{MediaProjectionManager pm=(MediaProjectionManager)activity.getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            activity.startActivityForResult(pm.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()),PROJECTION);
        }catch(Exception e){message("Hljóðgreining","Boxið gat ekki opnað leyfisgluggann. "+e.getClass().getSimpleName());}
    }
    public void permissionResult(int request,int[] grant){if(request==AUDIO_PERMISSION){if(grant.length>0&&grant[0]==PackageManager.PERMISSION_GRANTED)begin();else message("Hljóðgreining","Leyfi var ekki veitt. Mæling er slökkt.");}}
    public void activityResult(int request,int result,Intent data){
        if(request!=PROJECTION)return;
        if(result!=Activity.RESULT_OK||data==null){message("Hljóðgreining","Mæling var ekki ræst.");return;}
        try{activity.startForegroundService(new Intent(activity,AudioDiagnosticService.class).putExtra("consent",data));}
        catch(Exception e){message("Hljóðgreining","Ekki tókst að ræsa mælingu. "+e.getClass().getSimpleName());}
    }
    private void closeServer(){ServerSocket s=server;server=null;if(s!=null)try{s.close();}catch(IOException ignored){}}
    public void shareDsp(){share(1);}
    public void sharePlayer(){share(2);}
    private void share(final boolean dsp){share(dsp?1:0);}
    private void share(final int kind){
        new Thread(new Runnable(){public void run(){try{
            final byte[] bytes=kind==2?PlayerLog.reportBytes(activity):kind==1?DspTrial.reportBytes(activity):AudioDiagnosticService.reportBytes(activity);closeServer();
            String host=null;
            Enumeration<NetworkInterface> interfaces=NetworkInterface.getNetworkInterfaces();
            while(interfaces.hasMoreElements()&&host==null){NetworkInterface ni=interfaces.nextElement();if(!ni.isUp()||ni.isLoopback())continue;
                Enumeration<InetAddress> addresses=ni.getInetAddresses();while(addresses.hasMoreElements()){InetAddress ip=addresses.nextElement();if(ip instanceof Inet4Address&&ip.isSiteLocalAddress()){host=ip.getHostAddress();break;}}}
            if(host==null)throw new IOException("Ekkert staðarnetsfang fannst");
            final ServerSocket listener=new ServerSocket(0,2,InetAddress.getByName(host));server=listener;listener.setSoTimeout(1000);
            byte[] random=new byte[16];new SecureRandom().nextBytes(random);StringBuilder token=new StringBuilder();for(byte b:random)token.append(String.format(Locale.US,"%02x",b&255));
            final String path="/"+token+(kind==2?"/hafid-spilari.jsonl":"/hafid-hljod.jsonl");
            final String address="http://"+host+":"+listener.getLocalPort()+path;
            final android.graphics.Bitmap qr=ReportQr.bitmap(address);
            activity.runOnUiThread(new Runnable(){public void run(){
                if(closed||activity.isFinishing())return;
                android.widget.LinearLayout row=new android.widget.LinearLayout(activity);row.setPadding(activity.dp(16),activity.dp(8),activity.dp(16),activity.dp(8));
                android.widget.ImageView image=new android.widget.ImageView(activity);image.setImageBitmap(qr);image.setContentDescription("QR-kóði fyrir greiningarskýrslu");
                row.addView(image,new android.widget.LinearLayout.LayoutParams(activity.dp(260),activity.dp(260)));
                android.widget.TextView help=new android.widget.TextView(activity);help.setTextSize(18);help.setPadding(activity.dp(20),activity.dp(8),0,0);
                help.setText("Skannaðu QR-kóðann með myndavél símans.\n\nSíminn þarf að vera á sama neti og boxið.\n\nSendu skrána svo í spjallið. Kóðinn gildir í 10 mínútur meðan appið er opið.");
                row.addView(help,new android.widget.LinearLayout.LayoutParams(activity.dp(230),-2));
                new AlertDialog.Builder(activity).setTitle("Sækja skýrslu").setView(row).setPositiveButton("Loka",null).show();
            }});
            long deadline=SystemClock.elapsedRealtime()+600000;
            while(!closed&&server==listener&&SystemClock.elapsedRealtime()<deadline){
                try(Socket client=listener.accept()){
                    DiagnosticHttp.serve(client,path,bytes);
                }catch(SocketTimeoutException ignored){}catch(IOException e){if(server!=listener)break;}
            }
            listener.close();if(server==listener)server=null;
        }catch(final Exception e){activity.runOnUiThread(new Runnable(){public void run(){message("Skýrsla","Ekki tókst að opna skýrslu. Skýrsla þarf að vera til og boxið þarf að vera á staðarneti.\n"+e.getMessage());}});}}},"HafidDiagnosticReport").start();
    }
    public void close(){closed=true;closeServer();}
}

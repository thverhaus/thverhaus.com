package is.hafid.mtv;

import java.io.*;
import java.net.Socket;
import java.util.Locale;

/** One bounded, read-only HTTP request. Consume all headers BEFORE replying:
 * closing a socket with unread incoming headers resets/truncates large replies. */
public final class DiagnosticHttp {
    private DiagnosticHttp() {}
    private static String line(InputStream in)throws IOException{
        StringBuilder s=new StringBuilder();int c;
        while((c=in.read())!=-1){if(c=='\n')return s.toString();if(c!='\r')s.append((char)c);if(s.length()>8192)throw new IOException("Header line too large");}
        throw new EOFException("Incomplete HTTP request");
    }
    public static void serve(Socket socket,String path,byte[] report)throws IOException{
        socket.setSoTimeout(10000);
        InputStream in=new BufferedInputStream(socket.getInputStream());
        String request=line(in),range=null;int total=request.length();boolean body=false;
        for(;;){String header=line(in);total+=header.length()+2;if(total>16384)throw new IOException("Headers too large");if(header.length()==0)break;
            int colon=header.indexOf(':');if(colon<1)throw new IOException("Malformed header");
            String name=header.substring(0,colon).trim().toLowerCase(Locale.US),value=header.substring(colon+1).trim();
            if(name.equals("range"))range=value;
            if(name.equals("transfer-encoding")||(name.equals("content-length")&&!value.equals("0")))body=true;
        }
        boolean head=request.equals("HEAD "+path+" HTTP/1.1")||request.equals("HEAD "+path+" HTTP/1.0");
        boolean valid=head||request.equals("GET "+path+" HTTP/1.1")||request.equals("GET "+path+" HTTP/1.0");
        int status=valid&&!body?200:404,start=0,end=report.length-1;String extra="";
        if(status==200&&range!=null&&!head){
            try{
                if(!range.matches("bytes=[0-9]+-[0-9]*"))throw new IllegalArgumentException();
                String[] bounds=range.substring(6).split("-",-1);
                long first=Long.parseLong(bounds[0]),last=bounds[1].length()==0?end:Long.parseLong(bounds[1]);
                if(first<0||first>=report.length||last<first)throw new IllegalArgumentException();
                start=(int)first;end=(int)Math.min(last,end);status=206;
                extra="Content-Range: bytes "+start+"-"+end+"/"+report.length+"\r\n";
            }catch(RuntimeException e){status=416;extra="Content-Range: bytes */"+report.length+"\r\n";}
        }
        byte[] payload=(status==200||status==206)?report:(status==416?"Range not satisfiable":"Not found").getBytes("UTF-8");
        int length=(status==200||status==206)?Math.max(0,end-start+1):payload.length;
        String reason=status==200?"OK":status==206?"Partial Content":status==416?"Range Not Satisfiable":"Not Found";
        String headers="HTTP/1.1 "+status+" "+reason+"\r\nContent-Type: application/octet-stream\r\nContent-Length: "+length+"\r\n"+extra+
            "Accept-Ranges: bytes\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n"+
            ((status==200||status==206)?"Content-Disposition: attachment; filename=hafid-hljod.jsonl\r\n":"")+"Connection: close\r\n\r\n";
        OutputStream out=new BufferedOutputStream(socket.getOutputStream());out.write(headers.getBytes("US-ASCII"));
        if(!head)out.write(payload,(status==200||status==206)?start:0,length);
        out.flush();socket.shutdownOutput();
    }
}

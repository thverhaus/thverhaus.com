package is.hafid.mtv;

import java.io.*;

/** Append-only across starts, stops and application updates. */
public final class DspReportFile {
    private static final Object LOCK=new Object();
    private DspReportFile(){}
    public static void append(File file,String json)throws IOException{
        synchronized(LOCK){try(FileOutputStream out=new FileOutputStream(file,true)){out.write((json+"\n").getBytes("UTF-8"));}}
    }
    public static byte[] read(File file)throws IOException{
        synchronized(LOCK){try(InputStream in=new FileInputStream(file);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] bytes=new byte[8192];int n;while((n=in.read(bytes))!=-1)out.write(bytes,0,n);return out.toByteArray();
        }}
    }
}

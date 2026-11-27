package is.hafid.mtv;

import android.graphics.Bitmap;
import com.google.zxing.*;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import java.util.*;

/** All QR generation stays on-device; the report URL is never sent elsewhere. */
public final class ReportQr {
    private ReportQr(){}
    public static Bitmap bitmap(String address)throws Exception{
        Map<EncodeHintType,Object> hints=new EnumMap<EncodeHintType,Object>(EncodeHintType.class);
        hints.put(EncodeHintType.MARGIN,4);hints.put(EncodeHintType.ERROR_CORRECTION,ErrorCorrectionLevel.M);
        BitMatrix matrix=new MultiFormatWriter().encode(address,BarcodeFormat.QR_CODE,640,640,hints);
        int[] pixels=new int[640*640];for(int y=0;y<640;y++)for(int x=0;x<640;x++)pixels[y*640+x]=matrix.get(x,y)?0xff000000:0xffffffff;
        return Bitmap.createBitmap(pixels,640,640,Bitmap.Config.ARGB_8888);
    }
}

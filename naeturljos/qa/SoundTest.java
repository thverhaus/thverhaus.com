import is.thverhaus.naeturljos.FireSound;
/** Keyrir hljóðið í 60 sek án tækis: ekkert NaN, enginn klippingur, hæfilegur styrkur, snark heyrist. */
public class SoundTest { public static void main(String[] a) throws Exception {
  int rate=44100, secs=60; FireSound f=new FireSound(rate); float[] c=new float[rate];
  double pk=0,sum=0; long n=0; java.io.DataOutputStream o=new java.io.DataOutputStream(new java.io.FileOutputStream(a[0]));
  int wavSecs=20; int data=rate*wavSecs*2;
  o.writeBytes("RIFF"); o.writeInt(Integer.reverseBytes(36+data)); o.writeBytes("WAVEfmt "); o.writeInt(Integer.reverseBytes(16));
  o.writeShort(Short.reverseBytes((short)1)); o.writeShort(Short.reverseBytes((short)1)); o.writeInt(Integer.reverseBytes(rate));
  o.writeInt(Integer.reverseBytes(rate*2)); o.writeShort(Short.reverseBytes((short)2)); o.writeShort(Short.reverseBytes((short)16));
  o.writeBytes("data"); o.writeInt(Integer.reverseBytes(data));
  for(int s=0;s<secs;s++){ f.fill(c,rate); for(float v:c){ if(Float.isNaN(v)||Math.abs(v)>1f) throw new RuntimeException("bad sample "+v); pk=Math.max(pk,Math.abs(v)); sum+=v*v; n++; if(s<wavSecs) o.writeShort(Short.reverseBytes((short)(v*32767))); } }
  o.close(); double rms=Math.sqrt(sum/n);
  System.out.printf("peak=%.3f rms=%.4f%n",pk,rms);
  if(rms<0.01||rms>0.2||pk>0.95) throw new RuntimeException("level out of range");
}}

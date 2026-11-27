package is.hafid.mtv;

import java.util.ArrayList;

/** Stereo 48 kHz BS.1770 K weighting, 400 ms blocks / 100 ms hop.
 * Integrated absolute (-70) and relative (-10) gates. No true-peak estimate.
 * Session/track measurements only: these are not source-file LUFS values. */
public final class LoudnessMeter {
    private final double[][] s = new double[2][8];
    private final double[] ring = new double[19200];
    private final ArrayList<Double> blocks = new ArrayList<Double>();
    private int at, filled, hop;
    private double energy, raw, peak;
    private long frames, nonzero;
    private double filter(double x, int ch) {
        double[] z=s[ch];
        double y=1.53512485958697*x-2.69169618940638*z[0]+1.19839281085285*z[1]+1.69065929318241*z[2]-.73248077421585*z[3];
        z[1]=z[0];z[0]=x;z[3]=z[2];z[2]=y;
        double out=y-2*z[4]+z[5]+1.99004745483398*z[6]-.99007225036621*z[7];
        z[5]=z[4];z[4]=y;z[7]=z[6];z[6]=out;return out;
    }
    public void add(short[] samples,int count) {
        for(int i=0;i+1<count;i+=2){
            double l=samples[i]/32768.0,r=samples[i+1]/32768.0;
            peak=Math.max(peak,Math.max(Math.abs(l),Math.abs(r)));
            raw+=(l*l+r*r)/2;frames++;if(samples[i]!=0||samples[i+1]!=0)nonzero++;
            double kl=filter(l,0),kr=filter(r,1),v=kl*kl+kr*kr;
            energy+=v-ring[at];ring[at]=v;at=(at+1)%ring.length;
            if(filled<ring.length)filled++;
            if(++hop==4800){hop=0;if(filled==ring.length)blocks.add(Math.max(0,energy/ring.length));}
        }
    }
    public static double lufs(double power){return power>0?-.691+10*Math.log10(power):Double.NEGATIVE_INFINITY;}
    public double momentary(){return filled==ring.length?lufs(Math.max(0,energy/ring.length)):Double.NEGATIVE_INFINITY;}
    public double integrated(){
        double sum=0;int n=0;
        for(double b:blocks)if(lufs(b)>=-70){sum+=b;n++;}
        if(n==0)return Double.NEGATIVE_INFINITY;
        double gate=lufs(sum/n)-10;sum=0;n=0;
        for(double b:blocks)if(lufs(b)>=Math.max(-70,gate)){sum+=b;n++;}
        return n>0?lufs(sum/n):Double.NEGATIVE_INFINITY;
    }
    public double peakDb(){return peak>0?20*Math.log10(peak):Double.NEGATIVE_INFINITY;}
    public double rmsDb(){return frames>0&&raw>0?10*Math.log10(raw/frames):Double.NEGATIVE_INFINITY;}
    public double seconds(){return frames/48000.0;}
    public long nonzeroFrames(){return nonzero;}
}

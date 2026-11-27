package is.hafid.mtv;

import java.net.URI;
import java.util.Arrays;

/** Single in-app resource route; never a general proxy or security override. */
public final class DspModulePolicy {
    public static final String PATH="/__hafid_dsp_worklet_v1.js";
    private DspModulePolicy(){}
    public static boolean matches(String address,String method,boolean enabled){
        if(!enabled||!"GET".equals(method))return false;
        try{URI u=new URI(address);return "https".equals(u.getScheme())
            &&Arrays.asList("www.youtube.com","youtube.com","www.youtube-nocookie.com","youtube-nocookie.com").contains(u.getHost())
            &&(u.getPort()==-1||u.getPort()==443)&&u.getRawUserInfo()==null&&u.getRawQuery()==null&&u.getRawFragment()==null
            &&PATH.equals(u.getRawPath());
        }catch(Exception e){return false;}
    }
}

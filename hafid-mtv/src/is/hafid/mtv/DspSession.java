package is.hafid.mtv;

import java.util.UUID;

/** User intent is independent of any one YouTube frame, song or dialog. */
public final class DspSession {
    private volatile boolean requested;
    private String id="",track="",blockedTrack=null;
    public void start(){if(!requested){id=UUID.randomUUID().toString();blockedTrack=null;requested=true;}}
    public void stop(){requested=false;}
    public boolean requested(){return requested;}
    public String id(){return id;}
    public boolean track(String value){if(value==null||value.length()==0)return false;boolean changed=!track.equals(value);track=value;if(changed)blockedTrack=null;return changed;}
    public void failCurrent(){blockedTrack=track;}
    public boolean shouldProcess(){return requested&&!track.equals(blockedTrack);}
}

package is.thverhaus.naeturljos;

/** Small, testable error formatter. No response bodies or secrets shown. */
public final class UpdateFailure {
    private UpdateFailure() {}
    public static String detail(Throwable error) {
        StringBuilder out=new StringBuilder();Throwable t=error;
        for(int i=0;t!=null&&i<4;i++,t=t.getCause()){
            if(i>0)out.append("\n");
            out.append(t.getClass().getSimpleName());
            String message=t.getMessage();
            if(message!=null){message=message.replaceAll("[\\r\\n\\t]+"," ");if(message.length()>220)message=message.substring(0,220);out.append(": ").append(message);}
        }
        return out.toString();
    }
    public static boolean retryable(Throwable error) {
        // Do not retry certificate failures, malformed metadata, policy or package errors.
        return error instanceof java.net.UnknownHostException||error instanceof java.net.SocketTimeoutException
            ||error instanceof java.net.ConnectException||error instanceof java.net.SocketException;
    }
}

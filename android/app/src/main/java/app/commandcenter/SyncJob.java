package app.commandcenter;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Sends waiting changes once there is a connection, even if the app was closed. */
public class SyncJob extends JobService {
    @Override public boolean onStartJob(JobParameters p) {
        Net.later(this, () -> jobFinished(p, !Store.state(this).equals("out") && Store.queue(this).length() > 0));
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return true; }
}

/**
 * Session Performance Monitor
 * 
 * Tracks entire bot session flow and identifies bottlenecks
 * Features:
 * - Phase-by-phase timing (initialization, trading, recovery)
 * - Critical path analysis (what slows down the session?)
 * - Connection reuse tracking
 * - Smooth session flow optimization
 * - Real-time health metrics
 */

export class SessionPerformanceMonitor {
  constructor(options = {}) {
    this.options = {
      enableDetailedLogging: options.enableDetailedLogging !== false,
      enableMetricsCollection: options.enableMetricsCollection !== false
    };

    // Current session tracking
    this.currentSession = null;
    this.sessions = []; // Keep last 50 sessions for analysis
    this.maxHistoricalSessions = 50;

    // Phase tracking
    this.phases = new Map(); // phaseName -> { startTime, endTime, duration, status }
    this.phaseSequence = []; // Order of phases executed
  }

  /**
   * Start new session
   */
  startSession(sessionId = null) {
    const id = sessionId || `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    this.currentSession = {
      id,
      startTime: Date.now(),
      endTime: null,
      totalDuration: null,
      status: 'running',
      phases: {},
      bottlenecks: [],
      connectionReuse: {
        created: 0,
        reused: 0
      },
      memoryUsage: null,
      finalReport: null
    };

    this.phases.clear();
    this.phaseSequence = [];

    if (this.options.enableDetailedLogging) {
      console.log(`\n🎬 [SessionMonitor] NEW SESSION STARTED: ${id}`);
    }

    return id;
  }

  /**
   * Start phase (e.g., 'initialization', 'first-trade', 'recovery')
   */
  startPhase(phaseName) {
    if (!this.currentSession) {
      console.warn(`⚠️ [SessionMonitor] No active session. Start session first.`);
      return;
    }

    const phaseData = {
      name: phaseName,
      startTime: Date.now(),
      endTime: null,
      duration: null,
      status: 'running',
      subPhases: [],
      events: []
    };

    this.phases.set(phaseName, phaseData);
    this.phaseSequence.push(phaseName);

    if (this.options.enableDetailedLogging) {
      console.log(`  ├─ 🔄 Phase: ${phaseName} [STARTED]`);
    }

    return {
      phase: phaseName,
      timestamp: phaseData.startTime
    };
  }

  /**
   * Record event within current phase
   */
  recordPhaseEvent(eventName, metadata = {}) {
    if (!this.currentSession || this.phaseSequence.length === 0) return;

    const currentPhaseName = this.phaseSequence[this.phaseSequence.length - 1];
    const phase = this.phases.get(currentPhaseName);
    
    if (!phase) return;

    const event = {
      name: eventName,
      timestamp: Date.now(),
      metadata
    };

    phase.events.push(event);

    if (this.options.enableDetailedLogging) {
      console.log(`    └─ 📍 ${eventName}${metadata.duration ? ` (${metadata.duration}ms)` : ''}`);
    }
  }

  /**
   * End phase
   */
  endPhase(phaseName, status = 'completed') {
    const phase = this.phases.get(phaseName);
    if (!phase) {
      console.warn(`⚠️ [SessionMonitor] Phase not found: ${phaseName}`);
      return;
    }

    phase.endTime = Date.now();
    phase.duration = phase.endTime - phase.startTime;
    phase.status = status;

    if (this.currentSession) {
      this.currentSession.phases[phaseName] = phase;
    }

    if (this.options.enableDetailedLogging) {
      const statusEmoji = status === 'completed' ? '✅' : status === 'failed' ? '❌' : '⚠️';
      console.log(`  └─ ${statusEmoji} Phase: ${phaseName} [${status.toUpperCase()}] (${phase.duration}ms)`);
    }

    return phase;
  }

  /**
   * End current session and generate report
   */
  endSession(status = 'completed') {
    if (!this.currentSession) {
      console.warn('⚠️ [SessionMonitor] No active session');
      return;
    }

    // Close any open phases
    for (const phase of this.phases.values()) {
      if (phase.status === 'running') {
        this.endPhase(phase.name, 'incomplete');
      }
    }

    this.currentSession.endTime = Date.now();
    this.currentSession.totalDuration = this.currentSession.endTime - this.currentSession.startTime;
    this.currentSession.status = status;

    // Generate report
    const report = this.generateSessionReport();
    this.currentSession.finalReport = report;

    // Store session
    this.sessions.push(this.currentSession);
    if (this.sessions.length > this.maxHistoricalSessions) {
      this.sessions.shift();
    }

    if (this.options.enableDetailedLogging) {
      console.log(`\n📊 [SessionMonitor] SESSION ENDED: ${this.currentSession.id}`);
      console.log(`   Total Duration: ${this.currentSession.totalDuration}ms`);
      console.log(`   Status: ${status}`);
      if (report.bottlenecks && report.bottlenecks.length > 0) {
        console.log(`   ⚠️  Bottlenecks Found: ${report.bottlenecks.map(b => `${b.phase}(${b.duration}ms)`).join(', ')}`);
      }
    }

    const sessionReport = this.currentSession;
    this.currentSession = null;
    this.phases.clear();
    this.phaseSequence = [];

    return sessionReport;
  }

  /**
   * Generate detailed session report
   */
  generateSessionReport() {
    const phases = Object.entries(this.currentSession.phases);
    
    if (phases.length === 0) {
      return { error: 'No phases recorded' };
    }

    // Sort by duration to find bottlenecks
    const sorted = phases.map(([name, data]) => ({
      phase: name,
      duration: data.duration,
      status: data.status
    })).sort((a, b) => b.duration - a.duration);

    // Identify bottlenecks (phases taking > 20% of total time)
    const bottlenecks = sorted.filter(
      p => p.duration > (this.currentSession.totalDuration * 0.2)
    );

    // Calculate efficiency metrics
    const totalDuration = this.currentSession.totalDuration;
    const successfulPhases = phases.filter(([, p]) => p.status === 'completed').length;
    const failedPhases = phases.filter(([, p]) => p.status === 'failed').length;

    // Connection reuse ratio
    const connectionReuse = this.currentSession.connectionReuse.reused / 
      (this.currentSession.connectionReuse.reused + this.currentSession.connectionReuse.created || 1);

    return {
      sessionId: this.currentSession.id,
      totalDuration: totalDuration,
      phaseCount: phases.length,
      successfulPhases,
      failedPhases,
      phases: Object.fromEntries(phases),
      phasesByDuration: sorted,
      bottlenecks: bottlenecks,
      efficiency: {
        successRate: successfulPhases / phases.length,
        connectionReuseRatio: connectionReuse,
        avgPhaseTime: totalDuration / phases.length
      }
    };
  }

  /**
   * Track connection reuse
   */
  recordConnectionCreated() {
    if (this.currentSession) {
      this.currentSession.connectionReuse.created++;
    }
  }

  recordConnectionReused() {
    if (this.currentSession) {
      this.currentSession.connectionReuse.reused++;
    }
  }

  /**
   * Get comparison between sessions
   */
  compareWithPreviousSessions(count = 5) {
    if (this.sessions.length === 0) {
      return { error: 'No previous sessions' };
    }

    const recentSessions = this.sessions.slice(-count);
    const durations = recentSessions.map(s => s.totalDuration);
    
    const avgDuration = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
    const minDuration = Math.min(...durations);
    const maxDuration = Math.max(...durations);
    const trend = durations[durations.length - 1] - durations[0];

    return {
      sessionsAnalyzed: recentSessions.length,
      avgDuration,
      minDuration,
      maxDuration,
      trend: trend > 0 ? `⬆️ Degrading (+${trend}ms)` : trend < 0 ? `⬇️ Improving (${trend}ms)` : '➡️ Stable',
      sessions: recentSessions.map(s => ({
        id: s.id,
        duration: s.totalDuration,
        status: s.status,
        phaseCount: Object.keys(s.phases).length
      }))
    };
  }

  /**
   * Identify patterns in session failures
   */
  analyzeFailurePatterns() {
    const failedSessions = this.sessions.filter(s => s.status !== 'completed');
    
    if (failedSessions.length === 0) {
      return { analysis: 'No failures detected' };
    }

    const failurePhases = new Map();
    
    for (const session of failedSessions) {
      for (const [phaseName, phase] of Object.entries(session.phases)) {
        if (phase.status === 'failed') {
          if (!failurePhases.has(phaseName)) {
            failurePhases.set(phaseName, { count: 0, totalDuration: 0 });
          }
          const record = failurePhases.get(phaseName);
          record.count++;
          record.totalDuration += phase.duration;
        }
      }
    }

    const topFailures = Array.from(failurePhases.entries())
      .map(([phase, data]) => ({
        phase,
        failureCount: data.count,
        avgDuration: Math.round(data.totalDuration / data.count)
      }))
      .sort((a, b) => b.failureCount - a.failureCount);

    return {
      totalFailedSessions: failedSessions.length,
      failureRate: failedSessions.length / this.sessions.length,
      topFailingPhases: topFailures
    };
  }

  /**
   * Get real-time health status
   */
  getHealthStatus() {
    if (!this.currentSession) {
      return { status: 'inactive' };
    }

    const elapsed = Date.now() - this.currentSession.startTime;
    const currentPhase = this.phaseSequence[this.phaseSequence.length - 1];

    return {
      status: 'active',
      sessionId: this.currentSession.id,
      elapsed,
      currentPhase,
      phaseCount: this.phaseSequence.length,
      connectionReuseRatio: this.currentSession.connectionReuse.reused / 
        (this.currentSession.connectionReuse.reused + this.currentSession.connectionReuse.created || 1)
    };
  }

  /**
   * Export all metrics for analysis
   */
  exportMetrics() {
    return {
      currentSession: this.currentSession,
      historicalSessions: this.sessions,
      summary: {
        totalSessions: this.sessions.length,
        avgDuration: Math.round(
          this.sessions.reduce((sum, s) => sum + s.totalDuration, 0) / (this.sessions.length || 1)
        ),
        failureRate: this.sessions.filter(s => s.status !== 'completed').length / (this.sessions.length || 1),
        successRate: this.sessions.filter(s => s.status === 'completed').length / (this.sessions.length || 1)
      }
    };
  }

  /**
   * Clear historical sessions
   */
  clearHistory() {
    this.sessions = [];
  }
}

export default SessionPerformanceMonitor;
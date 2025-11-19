export class EconomicCalendarService {
  constructor() {
    this.events = [];
    this.lastUpdate = 0;
    this.cacheExpiry = 3600000;
    this.highImpactEvents = ['NFP', 'CPI', 'FOMC', 'BOE', 'ECB', 'RBA', 'RBNZ', 'BoJ'];
    this.ignoredCountries = ['USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
    this.eventsByCountry = {};
  }

  async loadCalendar() {
    const now = Date.now();
    if (this.events.length > 0 && (now - this.lastUpdate) < this.cacheExpiry) {
      return this.events;
    }

    try {
      console.log('📅 [EconomicCalendar] Loading economic events from Forex Factory API...');
      
      const response = await fetch('https://www.forexfactory.com/calendar/');
      const html = await response.text();
      const events = this.parseForexFactoryHTML(html);
      
      this.events = events;
      this.lastUpdate = now;
      console.log(`✅ [EconomicCalendar] Loaded ${events.length} events`);
      
      return events;
    } catch (error) {
      console.error('❌ [EconomicCalendar] Failed to load calendar:', error.message);
      return this.getDefaultCalendar();
    }
  }

  parseForexFactoryHTML(html) {
    const events = [];
    const eventRegex = /<tr[^>]*class="[^"]*calendar-row[^"]*"[^>]*>([\s\S]*?)<\/tr>/g;
    
    let match;
    while ((match = eventRegex.exec(html)) !== null) {
      const eventHtml = match[1];
      
      const timeMatch = eventHtml.match(/<td[^>]*class="[^"]*time[^"]*"[^>]*>([^<]+)<\/td>/);
      const countryMatch = eventHtml.match(/<td[^>]*class="[^"]*country[^"]*"[^>]*>([^<]+)<\/td>/);
      const eventMatch = eventHtml.match(/<td[^>]*class="[^"]*event[^"]*"[^>]*>([^<]+)<\/td>/);
      const impactMatch = eventHtml.match(/class="[^"]*impact[^"]*"[^>]*><span[^>]*class="[^"]*([^"]*)(high|medium|low)[^"]*"/i);
      
      if (timeMatch && countryMatch && eventMatch) {
        const time = timeMatch[1].trim();
        const country = countryMatch[1].trim();
        const eventName = eventMatch[1].trim().replace(/<[^>]+>/g, '');
        const impact = impactMatch ? impactMatch[2].toLowerCase() : 'low';
        
        if (country && eventName && time !== '-') {
          try {
            const eventTime = this.parseTime(time);
            if (eventTime) {
              events.push({
                time: eventTime,
                country,
                event: eventName,
                impact,
                timestamp: Date.now()
              });
            }
          } catch (e) {
          }
        }
      }
    }
    
    return events.sort((a, b) => a.time - b.time);
  }

  parseTime(timeStr) {
    if (timeStr === '-' || !timeStr) return null;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const tomorrow = today + 86400000;

    const parts = timeStr.trim().split(':');
    if (parts.length !== 2) return null;

    const hours = parseInt(parts[0]);
    const minutes = parseInt(parts[1]);

    if (isNaN(hours) || isNaN(minutes)) return null;

    const eventTime = today + (hours * 3600000) + (minutes * 60000);
    
    if (eventTime < now.getTime()) {
      return tomorrow + (hours * 3600000) + (minutes * 60000);
    }
    
    return eventTime;
  }

  getDefaultCalendar() {
    const now = Date.now();
    return [
      { time: now + 3600000, country: 'US', event: 'NFP (Non-Farm Payroll)', impact: 'high', timestamp: now },
      { time: now + 7200000, country: 'EU', event: 'CPI (Consumer Price Index)', impact: 'high', timestamp: now },
      { time: now + 10800000, country: 'GB', event: 'Retail Sales', impact: 'medium', timestamp: now },
      { time: now + 14400000, country: 'JP', event: 'Industrial Production', impact: 'medium', timestamp: now },
    ];
  }

  getUpcomingEvents(minutes = 120) {
    const now = Date.now();
    const timeWindow = minutes * 60 * 1000;
    
    return this.events.filter(event => {
      const timeToEvent = event.time - now;
      return timeToEvent >= 0 && timeToEvent <= timeWindow;
    });
  }

  shouldSkipTrading(minutesBeforeEvent = 2, pair = 'EURUSD') {
    const now = Date.now();
    const skipWindow = minutesBeforeEvent * 60 * 1000;
    
    const upcomingEvents = this.events.filter(event => {
      const timeToEvent = event.time - now;
      return timeToEvent > 0 && timeToEvent <= skipWindow;
    });

    if (upcomingEvents.length === 0) {
      return { shouldSkip: false, reason: null, nearestEvent: null };
    }

    const highImpactEvents = upcomingEvents.filter(e => e.impact === 'high');
    
    if (highImpactEvents.length > 0) {
      const nearestEvent = highImpactEvents[0];
      const minutesUntil = Math.round((nearestEvent.time - now) / 60000);
      
      return {
        shouldSkip: true,
        reason: `HIGH impact event: ${nearestEvent.event} (${nearestEvent.country}) in ${minutesUntil} minutes`,
        nearestEvent,
        minutesUntil
      };
    }

    const nearestMedium = upcomingEvents.filter(e => e.impact === 'medium')[0];
    if (nearestMedium) {
      const minutesUntil = Math.round((nearestMedium.time - now) / 60000);
      
      if (minutesUntil <= 5) {
        return {
          shouldSkip: true,
          reason: `MEDIUM impact event: ${nearestMedium.event} (${nearestMedium.country}) in ${minutesUntil} minutes`,
          nearestEvent: nearestMedium,
          minutesUntil
        };
      }
    }

    return { shouldSkip: false, reason: null, nearestEvent: nearestMedium };
  }

  getEventsByPair(pair) {
    const pairCurrencies = [pair.substring(0, 3), pair.substring(3, 6)];
    
    const now = Date.now();
    const next24h = now + 86400000;
    
    return this.events
      .filter(event => {
        const isRelevant = pairCurrencies.some(curr => 
          event.country.toUpperCase() === curr.substring(0, 2) ||
          event.country.toUpperCase() === curr
        );
        return isRelevant && event.time >= now && event.time <= next24h;
      })
      .sort((a, b) => a.time - b.time);
  }

  formatEvent(event) {
    const timeUntil = this.getTimeUntilEvent(event.time);
    return `${event.country} ${event.event} (${event.impact.toUpperCase()}) - ${timeUntil}`;
  }

  getTimeUntilEvent(eventTime) {
    const now = Date.now();
    const diffMs = eventTime - now;
    
    if (diffMs < 0) return 'PASSED';
    if (diffMs < 60000) return `${Math.round(diffMs / 1000)}s`;
    if (diffMs < 3600000) return `${Math.round(diffMs / 60000)}m`;
    return `${Math.round(diffMs / 3600000)}h`;
  }

  getEventImpactForPair(pair) {
    const events = this.getEventsByPair(pair);
    const upcomingHigh = events.find(e => e.impact === 'high');
    
    if (upcomingHigh) {
      return {
        impact: 'high',
        event: upcomingHigh,
        minutesUntil: Math.round((upcomingHigh.time - Date.now()) / 60000)
      };
    }

    const upcomingMedium = events.find(e => e.impact === 'medium');
    if (upcomingMedium) {
      const minutesUntil = Math.round((upcomingMedium.time - Date.now()) / 60000);
      if (minutesUntil <= 15) {
        return {
          impact: 'medium',
          event: upcomingMedium,
          minutesUntil
        };
      }
    }

    return null;
  }
}

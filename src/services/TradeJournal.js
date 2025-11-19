// Trade Journal Service
// Manages trade journaling, insights, and learning

export class TradeJournal {
  constructor() {
    // Journal entries
    this.entries = [];
    
    // Templates
    this.templates = {
      default: [
        { type: 'text', label: 'Trade Summary', placeholder: 'Briefly describe this trade...' },
        { type: 'select', label: 'Market Conditions', options: [
          'Trending Up', 'Trending Down', 'Ranging', 'Volatile', 'Low Volatility',
          'News Driven', 'Pre-Event', 'Post-Event', 'Normal'
        ], multiple: true },
        { type: 'select', label: 'Emotions', options: [
          'Confident', 'Fearful', 'Greedy', 'Impatient', 'Patient',
          'Excited', 'Anxious', 'Calm', 'Frustrated', 'Satisfied'
        ], multiple: true },
        { type: 'text', label: 'What Went Well', placeholder: 'What aspects of this trade were executed well?' },
        { type: 'text', label: 'What Could Improve', placeholder: 'What could have been done better?' },
        { type: 'text', label: 'Lessons Learned', placeholder: 'What did you learn from this trade?' },
        { type: 'rating', label: 'Trade Execution Rating', min: 1, max: 10 },
        { type: 'image', label: 'Chart Screenshot' }
      ],
      quick: [
        { type: 'select', label: 'Trade Quality', options: [
          'Excellent', 'Good', 'Average', 'Poor', 'Terrible'
        ] },
        { type: 'select', label: 'Emotions', options: [
          'Confident', 'Fearful', 'Greedy', 'Impatient', 'Patient',
          'Excited', 'Anxious', 'Calm', 'Frustrated', 'Satisfied'
        ], multiple: true },
        { type: 'text', label: 'Quick Note', placeholder: 'Brief notes about this trade...' }
      ],
      detailed: [
        { type: 'text', label: 'Trade Summary', placeholder: 'Briefly describe this trade...' },
        { type: 'select', label: 'Trade Type', options: [
          'Trend Following', 'Counter-Trend', 'Breakout', 'Range Play',
          'News Event', 'Technical Pattern', 'Indicator Signal'
        ] },
        { type: 'select', label: 'Market Conditions', options: [
          'Trending Up', 'Trending Down', 'Ranging', 'Volatile', 'Low Volatility',
          'News Driven', 'Pre-Event', 'Post-Event', 'Normal'
        ], multiple: true },
        { type: 'select', label: 'Emotions', options: [
          'Confident', 'Fearful', 'Greedy', 'Impatient', 'Patient',
          'Excited', 'Anxious', 'Calm', 'Frustrated', 'Satisfied'
        ], multiple: true },
        { type: 'text', label: 'Entry Reason', placeholder: 'Why did you enter this trade?' },
        { type: 'text', label: 'Exit Reason', placeholder: 'Why did you exit this trade?' },
        { type: 'text', label: 'What Went Well', placeholder: 'What aspects of this trade were executed well?' },
        { type: 'text', label: 'What Could Improve', placeholder: 'What could have been done better?' },
        { type: 'text', label: 'Lessons Learned', placeholder: 'What did you learn from this trade?' },
        { type: 'rating', label: 'Trade Execution Rating', min: 1, max: 10 },
        { type: 'rating', label: 'Emotional Control Rating', min: 1, max: 10 },
        { type: 'rating', label: 'Trade Setup Quality', min: 1, max: 10 },
        { type: 'image', label: 'Entry Chart' },
        { type: 'image', label: 'Exit Chart' }
      ]
    };
    
    // Tags
    this.tags = [
      'Good Trade', 'Bad Trade', 'Followed Plan', 'Broke Rules',
      'Emotional Decision', 'Disciplined', 'Overtraded', 'Perfect Entry',
      'Perfect Exit', 'Missed Exit', 'Missed Entry', 'Revenge Trade',
      'FOMO Trade', 'News Event', 'Technical Pattern'
    ];
    
    // Emotions
    this.emotions = [
      'Confident', 'Fearful', 'Greedy', 'Impatient', 'Patient',
      'Excited', 'Anxious', 'Calm', 'Frustrated', 'Satisfied',
      'Regretful', 'Hopeful', 'Doubtful', 'Focused', 'Distracted'
    ];
    
    // Market conditions
    this.marketConditions = [
      'Trending Up', 'Trending Down', 'Ranging', 'Volatile', 'Low Volatility',
      'News Driven', 'Pre-Event', 'Post-Event', 'Normal', 'Choppy',
      'Breakout', 'Fakeout', 'Reversal', 'Continuation'
    ];
    
    // Insights
    this.insights = [];
    
    // Settings
    this.settings = {
      defaultTemplate: 'default',
      autoPromptForJournal: true,
      reminderFrequency: 'daily', // 'never', 'daily', 'weekly'
      journalReminders: true,
      insightGeneration: true,
      emotionTracking: true,
      requiredFields: ['Trade Summary', 'Lessons Learned']
    };
  }
  
  // Create a new journal entry
  createEntry(tradeId, data, template = this.settings.defaultTemplate) {
    // Validate required fields
    const templateFields = this.templates[template] || this.templates.default;
    const requiredFields = templateFields
      .filter(field => this.settings.requiredFields.includes(field.label))
      .map(field => field.label);
    
    const missingFields = requiredFields.filter(field => !data[field]);
    
    if (missingFields.length > 0) {
      return {
        success: false,
        error: `Missing required fields: ${missingFields.join(', ')}`
      };
    }
    
    // Create entry
    const entry = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
      tradeId,
      timestamp: new Date().toISOString(),
      template,
      data,
      tags: data.tags || [],
      emotions: data.emotions || [],
      marketConditions: data.marketConditions || [],
      rating: data.rating || 0
    };
    
    // Add to entries
    this.entries.push(entry);
    
    // Generate insights
    if (this.settings.insightGeneration) {
      this.generateInsights();
    }
    
    return {
      success: true,
      entry
    };
  }
  
  // Update an existing journal entry
  updateEntry(entryId, data) {
    const index = this.entries.findIndex(e => e.id === entryId);
    if (index === -1) {
      return {
        success: false,
        error: `Journal entry with ID ${entryId} not found`
      };
    }
    
    // Update entry
    this.entries[index] = {
      ...this.entries[index],
      data: { ...this.entries[index].data, ...data },
      tags: data.tags || this.entries[index].tags,
      emotions: data.emotions || this.entries[index].emotions,
      marketConditions: data.marketConditions || this.entries[index].marketConditions,
      rating: data.rating !== undefined ? data.rating : this.entries[index].rating,
      updatedAt: new Date().toISOString()
    };
    
    // Generate insights
    if (this.settings.insightGeneration) {
      this.generateInsights();
    }
    
    return {
      success: true,
      entry: this.entries[index]
    };
  }
  
  // Delete a journal entry
  deleteEntry(entryId) {
    const index = this.entries.findIndex(e => e.id === entryId);
    if (index === -1) {
      return {
        success: false,
        error: `Journal entry with ID ${entryId} not found`
      };
    }
    
    // Remove entry
    this.entries.splice(index, 1);
    
    // Generate insights
    if (this.settings.insightGeneration) {
      this.generateInsights();
    }
    
    return {
      success: true
    };
  }
  
  // Get all journal entries
  getEntries(filters = {}) {
    let filteredEntries = [...this.entries];
    
    // Apply filters
    if (filters.tradeId) {
      filteredEntries = filteredEntries.filter(e => e.tradeId === filters.tradeId);
    }
    
    if (filters.startDate) {
      filteredEntries = filteredEntries.filter(e => new Date(e.timestamp) >= new Date(filters.startDate));
    }
    
    if (filters.endDate) {
      filteredEntries = filteredEntries.filter(e => new Date(e.timestamp) <= new Date(filters.endDate));
    }
    
    if (filters.template) {
      filteredEntries = filteredEntries.filter(e => e.template === filters.template);
    }
    
    if (filters.tags && filters.tags.length > 0) {
      filteredEntries = filteredEntries.filter(e => 
        filters.tags.some(tag => e.tags.includes(tag))
      );
    }
    
    if (filters.emotions && filters.emotions.length > 0) {
      filteredEntries = filteredEntries.filter(e => 
        filters.emotions.some(emotion => e.emotions.includes(emotion))
      );
    }
    
    if (filters.marketConditions && filters.marketConditions.length > 0) {
      filteredEntries = filteredEntries.filter(e => 
        filters.marketConditions.some(condition => e.marketConditions.includes(condition))
      );
    }
    
    if (filters.minRating !== undefined) {
      filteredEntries = filteredEntries.filter(e => e.rating >= filters.minRating);
    }
    
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filteredEntries = filteredEntries.filter(e => {
        // Search in data fields
        const dataMatches = Object.values(e.data).some(value => 
          typeof value === 'string' && value.toLowerCase().includes(searchLower)
        );
        
        // Search in tags
        const tagMatches = e.tags.some(tag => 
          tag.toLowerCase().includes(searchLower)
        );
        
        return dataMatches || tagMatches;
      });
    }
    
    // Sort entries
    if (filters.sortBy) {
      filteredEntries.sort((a, b) => {
        if (filters.sortBy === 'timestamp') {
          return new Date(a.timestamp) - new Date(b.timestamp);
        } else if (filters.sortBy === 'rating') {
          return a.rating - b.rating;
        } else if (filters.sortBy === 'template') {
          return a.template.localeCompare(b.template);
        } else {
          return 0;
        }
      });
      
      if (filters.sortDirection === 'desc') {
        filteredEntries.reverse();
      }
    } else {
      // Default sort by timestamp (newest first)
      filteredEntries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    }
    
    return filteredEntries;
  }
  
  // Get journal entries for a specific trade
  getEntriesForTrade(tradeId) {
    return this.entries.filter(e => e.tradeId === tradeId)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  }
  
  // Get a specific journal entry
  getEntry(entryId) {
    return this.entries.find(e => e.id === entryId);
  }
  
  // Create a new template
  createTemplate(name, fields) {
    if (this.templates[name]) {
      return {
        success: false,
        error: `Template "${name}" already exists`
      };
    }
    
    this.templates[name] = fields;
    
    return {
      success: true,
      template: {
        name,
        fields
      }
    };
  }
  
  // Update an existing template
  updateTemplate(name, fields) {
    if (!this.templates[name]) {
      return {
        success: false,
        error: `Template "${name}" not found`
      };
    }
    
    this.templates[name] = fields;
    
    return {
      success: true,
      template: {
        name,
        fields
      }
    };
  }
  
  // Delete a template
  deleteTemplate(name) {
    if (!this.templates[name] || name === 'default') {
      return {
        success: false,
        error: `Cannot delete template "${name}"`
      };
    }
    
    delete this.templates[name];
    
    // If this was the default template, reset to 'default'
    if (this.settings.defaultTemplate === name) {
      this.settings.defaultTemplate = 'default';
    }
    
    return {
      success: true
    };
  }
  
  // Get all templates
  getTemplates() {
    return Object.entries(this.templates).map(([name, fields]) => ({
      name,
      fields
    }));
  }
  
  // Get a specific template
  getTemplate(name) {
    if (!this.templates[name]) {
      return null;
    }
    
    return {
      name,
      fields: this.templates[name]
    };
  }
  
  // Add a new tag
  addTag(tag) {
    if (this.tags.includes(tag)) {
      return {
        success: false,
        error: `Tag "${tag}" already exists`
      };
    }
    
    this.tags.push(tag);
    
    return {
      success: true,
      tags: this.tags
    };
  }
  
  // Remove a tag
  removeTag(tag) {
    const index = this.tags.indexOf(tag);
    if (index === -1) {
      return {
        success: false,
        error: `Tag "${tag}" not found`
      };
    }
    
    this.tags.splice(index, 1);
    
    return {
      success: true,
      tags: this.tags
    };
  }
  
  // Get all tags
  getTags() {
    return this.tags;
  }
  
  // Add a new emotion
  addEmotion(emotion) {
    if (this.emotions.includes(emotion)) {
      return {
        success: false,
        error: `Emotion "${emotion}" already exists`
      };
    }
    
    this.emotions.push(emotion);
    
    return {
      success: true,
      emotions: this.emotions
    };
  }
  
  // Remove an emotion
  removeEmotion(emotion) {
    const index = this.emotions.indexOf(emotion);
    if (index === -1) {
      return {
        success: false,
        error: `Emotion "${emotion}" not found`
      };
    }
    
    this.emotions.splice(index, 1);
    
    return {
      success: true,
      emotions: this.emotions
    };
  }
  
  // Get all emotions
  getEmotions() {
    return this.emotions;
  }
  
  // Add a new market condition
  addMarketCondition(condition) {
    if (this.marketConditions.includes(condition)) {
      return {
        success: false,
        error: `Market condition "${condition}" already exists`
      };
    }
    
    this.marketConditions.push(condition);
    
    return {
      success: true,
      marketConditions: this.marketConditions
    };
  }
  
  // Remove a market condition
  removeMarketCondition(condition) {
    const index = this.marketConditions.indexOf(condition);
    if (index === -1) {
      return {
        success: false,
        error: `Market condition "${condition}" not found`
      };
    }
    
    this.marketConditions.splice(index, 1);
    
    return {
      success: true,
      marketConditions: this.marketConditions
    };
  }
  
  // Get all market conditions
  getMarketConditions() {
    return this.marketConditions;
  }
  
  // Generate insights from journal entries
  generateInsights() {
    if (this.entries.length < 5) {
      return [];
    }
    
    const insights = [];
    
    // Emotion analysis
    this.analyzeEmotions(insights);
    
    // Market condition analysis
    this.analyzeMarketConditions(insights);
    
    // Tag analysis
    this.analyzeTags(insights);
    
    // Lesson analysis
    this.analyzeLessons(insights);
    
    // Rating analysis
    this.analyzeRatings(insights);
    
    // Store insights
    this.insights = insights;
    
    return insights;
  }
  
  // Analyze emotions
  analyzeEmotions(insights) {
    if (!this.settings.emotionTracking) {
      return;
    }
    
    const emotionCounts = {};
    const emotionTrades = {};
    
    // Count emotions and associated trades
    this.entries.forEach(entry => {
      entry.emotions.forEach(emotion => {
        if (!emotionCounts[emotion]) {
          emotionCounts[emotion] = 0;
          emotionTrades[emotion] = [];
        }
        
        emotionCounts[emotion]++;
        if (!emotionTrades[emotion].includes(entry.tradeId)) {
          emotionTrades[emotion].push(entry.tradeId);
        }
      });
    });
    
    // Find most common emotions
    const sortedEmotions = Object.entries(emotionCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    
    if (sortedEmotions.length > 0) {
      insights.push({
        id: 'emotion-frequency',
        type: 'emotion',
        title: 'Most Common Emotions',
        description: `Your most common emotions while trading are: ${sortedEmotions.map(([emotion]) => emotion).join(', ')}`,
        data: sortedEmotions,
        timestamp: new Date().toISOString()
      });
    }
    
    // Analyze emotion patterns
    // TODO: Implement more sophisticated emotion pattern analysis
  }
  
  // Analyze market conditions
  analyzeMarketConditions(insights) {
    const conditionCounts = {};
    const conditionTrades = {};
    
    // Count market conditions and associated trades
    this.entries.forEach(entry => {
      entry.marketConditions.forEach(condition => {
        if (!conditionCounts[condition]) {
          conditionCounts[condition] = 0;
          conditionTrades[condition] = [];
        }
        
        conditionCounts[condition]++;
        if (!conditionTrades[condition].includes(entry.tradeId)) {
          conditionTrades[condition].push(entry.tradeId);
        }
      });
    });
    
    // Find most common market conditions
    const sortedConditions = Object.entries(conditionCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    
    if (sortedConditions.length > 0) {
      insights.push({
        id: 'market-condition-frequency',
        type: 'market-condition',
        title: 'Most Common Market Conditions',
        description: `You most frequently trade in these market conditions: ${sortedConditions.map(([condition]) => condition).join(', ')}`,
        data: sortedConditions,
        timestamp: new Date().toISOString()
      });
    }
    
    // TODO: Analyze performance in different market conditions
  }
  
  // Analyze tags
  analyzeTags(insights) {
    const tagCounts = {};
    const tagTrades = {};
    
    // Count tags and associated trades
    this.entries.forEach(entry => {
      entry.tags.forEach(tag => {
        if (!tagCounts[tag]) {
          tagCounts[tag] = 0;
          tagTrades[tag] = [];
        }
        
        tagCounts[tag]++;
        if (!tagTrades[tag].includes(entry.tradeId)) {
          tagTrades[tag].push(entry.tradeId);
        }
      });
    });
    
    // Find most common tags
    const sortedTags = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    
    if (sortedTags.length > 0) {
      insights.push({
        id: 'tag-frequency',
        type: 'tag',
        title: 'Most Common Trade Tags',
        description: `Your most common trade tags are: ${sortedTags.map(([tag]) => tag).join(', ')}`,
        data: sortedTags,
        timestamp: new Date().toISOString()
      });
    }
    
    // Analyze specific tags
    if (tagCounts['Broke Rules'] && tagCounts['Broke Rules'] >= 3) {
      insights.push({
        id: 'rule-breaking',
        type: 'warning',
        title: 'Rule Breaking Pattern',
        description: `You've tagged ${tagCounts['Broke Rules']} trades with "Broke Rules". Consider reviewing your trading plan adherence.`,
        data: { count: tagCounts['Broke Rules'], trades: tagTrades['Broke Rules'] },
        timestamp: new Date().toISOString()
      });
    }
    
    if (tagCounts['Emotional Decision'] && tagCounts['Emotional Decision'] >= 3) {
      insights.push({
        id: 'emotional-trading',
        type: 'warning',
        title: 'Emotional Trading Pattern',
        description: `You've tagged ${tagCounts['Emotional Decision']} trades with "Emotional Decision". Consider implementing techniques to manage emotions while trading.`,
        data: { count: tagCounts['Emotional Decision'], trades: tagTrades['Emotional Decision'] },
        timestamp: new Date().toISOString()
      });
    }
  }
  
  // Analyze lessons
  analyzeLessons(insights) {
    // Extract lessons learned
    const lessons = this.entries
      .filter(entry => entry.data['Lessons Learned'])
      .map(entry => ({
        lesson: entry.data['Lessons Learned'],
        tradeId: entry.tradeId,
        timestamp: entry.timestamp
      }));
    
    if (lessons.length >= 5) {
      insights.push({
        id: 'recent-lessons',
        type: 'lesson',
        title: 'Recent Trading Lessons',
        description: 'You\'ve documented several trading lessons recently. Review them to reinforce your learning.',
        data: lessons.slice(0, 5),
        timestamp: new Date().toISOString()
      });
    }
    
    // TODO: Implement more sophisticated lesson analysis using NLP
  }
  
  // Analyze ratings
  analyzeRatings(insights) {
    // Get all entries with ratings
    const ratedEntries = this.entries.filter(entry => entry.rating > 0);
    
    if (ratedEntries.length < 5) {
      return;
    }
    
    // Calculate average rating
    const avgRating = ratedEntries.reduce((sum, entry) => sum + entry.rating, 0) / ratedEntries.length;
    
    // Get recent trend (last 5 entries)
    const recentEntries = ratedEntries
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 5);
    
    const recentAvgRating = recentEntries.reduce((sum, entry) => sum + entry.rating, 0) / recentEntries.length;
    
    const ratingTrend = recentAvgRating > avgRating ? 'improving' : recentAvgRating < avgRating ? 'declining' : 'stable';
    
    insights.push({
      id: 'rating-trend',
      type: 'rating',
      title: 'Trade Rating Trend',
      description: `Your self-assessment of trades is ${ratingTrend}. Overall average: ${avgRating.toFixed(1)}, Recent average: ${recentAvgRating.toFixed(1)}`,
      data: {
        overall: avgRating,
        recent: recentAvgRating,
        trend: ratingTrend
      },
      timestamp: new Date().toISOString()
    });
  }
  
  // Get insights
  getInsights(filters = {}) {
    // Generate insights if needed
    if (this.insights.length === 0) {
      this.generateInsights();
    }
    
    let filteredInsights = [...this.insights];
    
    // Apply filters
    if (filters.type) {
      filteredInsights = filteredInsights.filter(i => i.type === filters.type);
    }
    
    if (filters.startDate) {
      filteredInsights = filteredInsights.filter(i => new Date(i.timestamp) >= new Date(filters.startDate));
    }
    
    if (filters.endDate) {
      filteredInsights = filteredInsights.filter(i => new Date(i.timestamp) <= new Date(filters.endDate));
    }
    
    // Sort insights
    filteredInsights.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    
    return filteredInsights;
  }
  
  // Update settings
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
    return this.settings;
  }
  
  // Get settings
  getSettings() {
    return this.settings;
  }
  
  // Export journal data
  exportJournal() {
    return {
      entries: this.entries,
      templates: this.templates,
      tags: this.tags,
      emotions: this.emotions,
      marketConditions: this.marketConditions,
      insights: this.insights,
      settings: this.settings
    };
  }
  
  // Import journal data
  importJournal(data) {
    if (data.entries) this.entries = data.entries;
    if (data.templates) this.templates = data.templates;
    if (data.tags) this.tags = data.tags;
    if (data.emotions) this.emotions = data.emotions;
    if (data.marketConditions) this.marketConditions = data.marketConditions;
    if (data.insights) this.insights = data.insights;
    if (data.settings) this.settings = data.settings;
    
    return true;
  }
  
  // Reset journal
  resetJournal() {
    this.entries = [];
    this.insights = [];
    
    // Keep templates, tags, emotions, and market conditions
    
    return true;
  }
}

// Create singleton instance
export const tradeJournal = new TradeJournal();
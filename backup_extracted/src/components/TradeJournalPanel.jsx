import React, { useState, useEffect } from 'react';
import { tradeJournal } from '../services/TradeJournal';
import { performanceTracker } from '../services/PerformanceTracker';

const TradeJournalPanel = ({ trade, onClose }) => {
  const [journalEntries, setJournalEntries] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('default');
  const [templates, setTemplates] = useState([]);
  const [formData, setFormData] = useState({});
  const [tags, setTags] = useState([]);
  const [emotions, setEmotions] = useState([]);
  const [marketConditions, setMarketConditions] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedEmotions, setSelectedEmotions] = useState([]);
  const [selectedMarketConditions, setSelectedMarketConditions] = useState([]);
  const [rating, setRating] = useState(0);
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [viewMode, setViewMode] = useState('form'); // 'form', 'list', 'view'
  const [selectedEntryId, setSelectedEntryId] = useState(null);
  const [error, setError] = useState(null);
  
  // Load journal data on component mount
  useEffect(() => {
    loadJournalData();
  }, [trade]);
  
  // Load journal data
  const loadJournalData = () => {
    if (!trade) return;
    
    // Load templates
    const templateList = tradeJournal.getTemplates();
    setTemplates(templateList);
    
    // Load tags, emotions, and market conditions
    setTags(tradeJournal.getTags());
    setEmotions(tradeJournal.getEmotions());
    setMarketConditions(tradeJournal.getMarketConditions());
    
    // Load journal entries for this trade
    const entries = tradeJournal.getEntriesForTrade(trade.id);
    setJournalEntries(entries);
    
    // If there are entries, show the list view
    if (entries.length > 0) {
      setViewMode('list');
    } else {
      // Otherwise, show the form view
      setViewMode('form');
      
      // Initialize form with default template
      const defaultTemplate = tradeJournal.getSettings().defaultTemplate;
      setSelectedTemplate(defaultTemplate);
      
      // Pre-fill some fields based on trade data
      const initialData = {};
      
      // If trade has a result, pre-fill some fields
      if (trade.exitTime && trade.pnl !== undefined) {
        const result = trade.pnl > 0 ? 'winning' : trade.pnl < 0 ? 'losing' : 'breakeven';
        
        initialData['Trade Summary'] = `${result === 'winning' ? 'Profitable' : result === 'losing' ? 'Unprofitable' : 'Breakeven'} ${trade.direction} trade on ${trade.asset}`;
        
        if (result === 'winning') {
          setSelectedTags(['Good Trade']);
        } else if (result === 'losing') {
          setSelectedTags(['Bad Trade']);
        }
      } else {
        initialData['Trade Summary'] = `${trade.direction} trade on ${trade.asset}`;
      }
      
      setFormData(initialData);
    }
  };
  
  // Handle template change
  const handleTemplateChange = (templateName) => {
    setSelectedTemplate(templateName);
    
    // Reset form data when template changes
    setFormData({});
    setSelectedTags([]);
    setSelectedEmotions([]);
    setSelectedMarketConditions([]);
    setRating(0);
  };
  
  // Handle form input change
  const handleInputChange = (field, value) => {
    setFormData({
      ...formData,
      [field]: value
    });
  };
  
  // Handle tag selection
  const handleTagToggle = (tag) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };
  
  // Handle emotion selection
  const handleEmotionToggle = (emotion) => {
    if (selectedEmotions.includes(emotion)) {
      setSelectedEmotions(selectedEmotions.filter(e => e !== emotion));
    } else {
      setSelectedEmotions([...selectedEmotions, emotion]);
    }
  };
  
  // Handle market condition selection
  const handleMarketConditionToggle = (condition) => {
    if (selectedMarketConditions.includes(condition)) {
      setSelectedMarketConditions(selectedMarketConditions.filter(c => c !== condition));
    } else {
      setSelectedMarketConditions([...selectedMarketConditions, condition]);
    }
  };
  
  // Handle rating change
  const handleRatingChange = (value) => {
    setRating(value);
  };
  
  // Submit journal entry
  const handleSubmit = () => {
    if (!trade) return;
    
    // Validate required fields
    const template = templates.find(t => t.name === selectedTemplate);
    if (!template) {
      setError('Invalid template');
      return;
    }
    
    const requiredFields = template.fields
      .filter(field => tradeJournal.getSettings().requiredFields.includes(field.label))
      .map(field => field.label);
    
    const missingFields = requiredFields.filter(field => !formData[field]);
    
    if (missingFields.length > 0) {
      setError(`Missing required fields: ${missingFields.join(', ')}`);
      return;
    }
    
    // Prepare data
    const entryData = {
      ...formData,
      tags: selectedTags,
      emotions: selectedEmotions,
      marketConditions: selectedMarketConditions,
      rating
    };
    
    let result;
    
    if (editingEntryId) {
      // Update existing entry
      result = tradeJournal.updateEntry(editingEntryId, entryData);
    } else {
      // Create new entry
      result = tradeJournal.createEntry(trade.id, entryData, selectedTemplate);
    }
    
    if (result.success) {
      // Add to performance tracker
      if (!editingEntryId) {
        performanceTracker.addJournalEntry(trade.id, {
          content: formData['Trade Summary'] || '',
          tags: selectedTags,
          emotions: selectedEmotions,
          lessonLearned: formData['Lessons Learned'] || '',
          marketConditions: selectedMarketConditions,
          rating
        });
      }
      
      // Reset form
      setFormData({});
      setSelectedTags([]);
      setSelectedEmotions([]);
      setSelectedMarketConditions([]);
      setRating(0);
      setEditingEntryId(null);
      setError(null);
      
      // Reload journal entries
      const entries = tradeJournal.getEntriesForTrade(trade.id);
      setJournalEntries(entries);
      
      // Switch to list view
      setViewMode('list');
    } else {
      setError(result.error);
    }
  };
  
  // Edit journal entry
  const handleEditEntry = (entryId) => {
    const entry = journalEntries.find(e => e.id === entryId);
    if (!entry) return;
    
    // Set editing entry ID
    setEditingEntryId(entryId);
    
    // Set template
    setSelectedTemplate(entry.template);
    
    // Set form data
    setFormData(entry.data);
    
    // Set tags, emotions, and market conditions
    setSelectedTags(entry.tags || []);
    setSelectedEmotions(entry.emotions || []);
    setSelectedMarketConditions(entry.marketConditions || []);
    
    // Set rating
    setRating(entry.rating || 0);
    
    // Switch to form view
    setViewMode('form');
  };
  
  // Delete journal entry
  const handleDeleteEntry = (entryId) => {
    if (window.confirm('Are you sure you want to delete this journal entry?')) {
      const result = tradeJournal.deleteEntry(entryId);
      
      if (result.success) {
        // Reload journal entries
        const entries = tradeJournal.getEntriesForTrade(trade.id);
        setJournalEntries(entries);
        
        // If no entries left, switch to form view
        if (entries.length === 0) {
          setViewMode('form');
        }
      }
    }
  };
  
  // View journal entry
  const handleViewEntry = (entryId) => {
    setSelectedEntryId(entryId);
    setViewMode('view');
  };
  
  // Render template fields
  const renderTemplateFields = () => {
    const template = templates.find(t => t.name === selectedTemplate);
    if (!template) return null;
    
    return template.fields.map((field, index) => {
      switch (field.type) {
        case 'text':
          return (
            <div key={index} className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {field.label}
                {tradeJournal.getSettings().requiredFields.includes(field.label) && (
                  <span className="text-red-500 ml-1">*</span>
                )}
              </label>
              <textarea
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                placeholder={field.placeholder || ''}
                rows={4}
                value={formData[field.label] || ''}
                onChange={(e) => handleInputChange(field.label, e.target.value)}
              />
            </div>
          );
        
        case 'select':
          return (
            <div key={index} className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {field.label}
                {tradeJournal.getSettings().requiredFields.includes(field.label) && (
                  <span className="text-red-500 ml-1">*</span>
                )}
              </label>
              {field.multiple ? (
                <div className="flex flex-wrap gap-2">
                  {field.options.map((option, optIndex) => (
                    <button
                      key={optIndex}
                      type="button"
                      className={`px-3 py-1 text-sm rounded-full ${
                        (field.label === 'Market Conditions' && selectedMarketConditions.includes(option)) ||
                        (field.label === 'Emotions' && selectedEmotions.includes(option)) ||
                        (formData[field.label] && formData[field.label].includes(option))
                          ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                          : 'bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200'
                      }`}
                      onClick={() => {
                        if (field.label === 'Market Conditions') {
                          handleMarketConditionToggle(option);
                        } else if (field.label === 'Emotions') {
                          handleEmotionToggle(option);
                        } else {
                          const currentValues = formData[field.label] || [];
                          if (currentValues.includes(option)) {
                            handleInputChange(
                              field.label,
                              currentValues.filter(v => v !== option)
                            );
                          } else {
                            handleInputChange(field.label, [...currentValues, option]);
                          }
                        }
                      }}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ) : (
                <select
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                  value={formData[field.label] || ''}
                  onChange={(e) => handleInputChange(field.label, e.target.value)}
                >
                  <option value="">Select {field.label}</option>
                  {field.options.map((option, optIndex) => (
                    <option key={optIndex} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        
        case 'rating':
          return (
            <div key={index} className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {field.label}
                {tradeJournal.getSettings().requiredFields.includes(field.label) && (
                  <span className="text-red-500 ml-1">*</span>
                )}
              </label>
              <div className="flex items-center">
                {[...Array(field.max || 10)].map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`w-8 h-8 rounded-full mx-1 ${
                      i < rating
                        ? 'bg-indigo-500 text-white'
                        : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                    }`}
                    onClick={() => handleRatingChange(i + 1)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
          );
        
        case 'image':
          return (
            <div key={index} className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {field.label}
              </label>
              <div className="mt-1 flex items-center">
                <span className="inline-block h-12 w-12 rounded-full overflow-hidden bg-gray-100">
                  {formData[field.label] ? (
                    <img
                      src={formData[field.label]}
                      alt={field.label}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <svg
                      className="h-full w-full text-gray-300"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M24 20.993V24H0v-2.996A14.977 14.977 0 0112.004 15c4.904 0 9.26 2.354 11.996 5.993zM16.002 8.999a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                  )}
                </span>
                <button
                  type="button"
                  className="ml-5 bg-white py-2 px-3 border border-gray-300 rounded-md shadow-sm text-sm leading-4 font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                  onClick={() => {
                    // In a real app, this would open a file picker
                    alert('Image upload not implemented in this demo');
                  }}
                >
                  Upload
                </button>
              </div>
            </div>
          );
        
        default:
          return null;
      }
    });
  };
  
  // Render tags section
  const renderTagsSection = () => {
    return (
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Tags
        </label>
        <div className="flex flex-wrap gap-2">
          {tags.map((tag, index) => (
            <button
              key={index}
              type="button"
              className={`px-3 py-1 text-sm rounded-full ${
                selectedTags.includes(tag)
                  ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                  : 'bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200'
              }`}
              onClick={() => handleTagToggle(tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>
    );
  };
  
  // Render journal entry
  const renderJournalEntry = (entry) => {
    const template = templates.find(t => t.name === entry.template);
    if (!template) return null;
    
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">
              {entry.data['Trade Summary'] || 'Journal Entry'}
            </h3>
            <p className="text-sm text-gray-500">
              {new Date(entry.timestamp).toLocaleString()}
            </p>
          </div>
          <div className="flex space-x-2">
            <button
              type="button"
              className="text-indigo-600 hover:text-indigo-800"
              onClick={() => handleEditEntry(entry.id)}
            >
              Edit
            </button>
            <button
              type="button"
              className="text-red-600 hover:text-red-800"
              onClick={() => handleDeleteEntry(entry.id)}
            >
              Delete
            </button>
          </div>
        </div>
        
        {entry.tags.length > 0 && (
          <div className="mb-3">
            <div className="flex flex-wrap gap-1">
              {entry.tags.map((tag, index) => (
                <span
                  key={index}
                  className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}
        
        {template.fields.map((field, index) => {
          if (!entry.data[field.label]) return null;
          
          return (
            <div key={index} className="mb-3">
              <div className="text-sm font-medium text-gray-700">{field.label}</div>
              <div className="text-sm text-gray-900 mt-1">
                {field.type === 'text' ? (
                  <p className="whitespace-pre-wrap">{entry.data[field.label]}</p>
                ) : field.type === 'select' ? (
                  Array.isArray(entry.data[field.label]) ? (
                    <div className="flex flex-wrap gap-1">
                      {entry.data[field.label].map((value, i) => (
                        <span
                          key={i}
                          className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800"
                        >
                          {value}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p>{entry.data[field.label]}</p>
                  )
                ) : field.type === 'rating' ? (
                  <div className="flex items-center">
                    {[...Array(field.max || 10)].map((_, i) => (
                      <span
                        key={i}
                        className={`w-6 h-6 rounded-full mx-1 flex items-center justify-center text-xs ${
                          i < entry.rating
                            ? 'bg-indigo-500 text-white'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {i + 1}
                      </span>
                    ))}
                  </div>
                ) : field.type === 'image' ? (
                  entry.data[field.label] && (
                    <img
                      src={entry.data[field.label]}
                      alt={field.label}
                      className="mt-1 h-48 w-auto object-cover rounded-md"
                    />
                  )
                ) : (
                  <p>{entry.data[field.label]}</p>
                )}
              </div>
            </div>
          );
        })}
        
        {entry.emotions.length > 0 && (
          <div className="mb-3">
            <div className="text-sm font-medium text-gray-700">Emotions</div>
            <div className="flex flex-wrap gap-1 mt-1">
              {entry.emotions.map((emotion, index) => (
                <span
                  key={index}
                  className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800"
                >
                  {emotion}
                </span>
              ))}
            </div>
          </div>
        )}
        
        {entry.marketConditions.length > 0 && (
          <div className="mb-3">
            <div className="text-sm font-medium text-gray-700">Market Conditions</div>
            <div className="flex flex-wrap gap-1 mt-1">
              {entry.marketConditions.map((condition, index) => (
                <span
                  key={index}
                  className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800"
                >
                  {condition}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };
  
  // If no trade is selected, show a message
  if (!trade) {
    return (
      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="text-center text-gray-500">
          Select a trade to view or add journal entries
        </div>
      </div>
    );
  }
  
  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Trade Journal</h2>
        <div className="flex space-x-2">
          {viewMode !== 'form' && (
            <button
              type="button"
              className="px-3 py-1 text-sm bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
              onClick={() => {
                setViewMode('form');
                setEditingEntryId(null);
                setFormData({});
                setSelectedTags([]);
                setSelectedEmotions([]);
                setSelectedMarketConditions([]);
                setRating(0);
              }}
            >
              New Entry
            </button>
          )}
          {viewMode === 'view' && (
            <button
              type="button"
              className="px-3 py-1 text-sm bg-gray-600 text-white rounded-md hover:bg-gray-700"
              onClick={() => setViewMode('list')}
            >
              Back to List
            </button>
          )}
          {viewMode === 'form' && journalEntries.length > 0 && (
            <button
              type="button"
              className="px-3 py-1 text-sm bg-gray-600 text-white rounded-md hover:bg-gray-700"
              onClick={() => setViewMode('list')}
            >
              Cancel
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="px-3 py-1 text-sm bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
              onClick={onClose}
            >
              Close
            </button>
          )}
        </div>
      </div>
      
      {/* Trade Summary */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <div className="text-sm text-gray-500">Asset</div>
            <div className="font-medium">{trade.asset}</div>
          </div>
          <div>
            <div className="text-sm text-gray-500">Direction</div>
            <div className="font-medium">{trade.direction}</div>
          </div>
          <div>
            <div className="text-sm text-gray-500">Entry Time</div>
            <div className="font-medium">{new Date(trade.entryTime).toLocaleString()}</div>
          </div>
          <div>
            <div className="text-sm text-gray-500">Entry Price</div>
            <div className="font-medium">${trade.entryPrice}</div>
          </div>
          {trade.exitTime && (
            <>
              <div>
                <div className="text-sm text-gray-500">Exit Time</div>
                <div className="font-medium">{new Date(trade.exitTime).toLocaleString()}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">Exit Price</div>
                <div className="font-medium">${trade.exitPrice}</div>
              </div>
              <div>
                <div className="text-sm text-gray-500">P&L</div>
                <div className={`font-medium ${trade.pnl > 0 ? 'text-green-600' : trade.pnl < 0 ? 'text-red-600' : ''}`}>
                  ${trade.pnl.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-sm text-gray-500">Exit Reason</div>
                <div className="font-medium">{trade.exitReason || 'N/A'}</div>
              </div>
            </>
          )}
        </div>
      </div>
      
      {/* Form View */}
      {viewMode === 'form' && (
        <div>
          {/* Template Selector */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Template
            </label>
            <select
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              value={selectedTemplate}
              onChange={(e) => handleTemplateChange(e.target.value)}
            >
              {templates.map((template, index) => (
                <option key={index} value={template.name}>
                  {template.name}
                </option>
              ))}
            </select>
          </div>
          
          {/* Template Fields */}
          {renderTemplateFields()}
          
          {/* Tags */}
          {renderTagsSection()}
          
          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md">
              {error}
            </div>
          )}
          
          {/* Submit Button */}
          <div className="flex justify-end">
            <button
              type="button"
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
              onClick={handleSubmit}
            >
              {editingEntryId ? 'Update Entry' : 'Save Entry'}
            </button>
          </div>
        </div>
      )}
      
      {/* List View */}
      {viewMode === 'list' && (
        <div>
          <h3 className="text-lg font-medium mb-4">Journal Entries ({journalEntries.length})</h3>
          
          {journalEntries.length > 0 ? (
            <div>
              {journalEntries.map(entry => (
                <div
                  key={entry.id}
                  className="cursor-pointer"
                  onClick={() => handleViewEntry(entry.id)}
                >
                  {renderJournalEntry(entry)}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-gray-500 py-8">
              No journal entries yet. Click "New Entry" to create one.
            </div>
          )}
        </div>
      )}
      
      {/* View Mode */}
      {viewMode === 'view' && selectedEntryId && (
        <div>
          {renderJournalEntry(journalEntries.find(e => e.id === selectedEntryId))}
        </div>
      )}
    </div>
  );
};

export default TradeJournalPanel;
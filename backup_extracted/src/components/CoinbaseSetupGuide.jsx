/**
 * Coinbase Setup Guide Component
 * Step-by-step guide for setting up Coinbase Advanced Trade API
 */

import React, { useState } from 'react';
import { 
  BookOpen, 
  ExternalLink, 
  CheckCircle, 
  AlertTriangle, 
  Key, 
  Shield, 
  Globe,
  Copy,
  Eye,
  EyeOff
} from 'lucide-react';

const CoinbaseSetupGuide = ({ onClose }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState(new Set());
  const [showApiKey, setShowApiKey] = useState(false);

  const steps = [
    {
      id: 1,
      title: "Create Coinbase Developer Account",
      description: "Sign up for Coinbase Developer Platform",
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">
            First, you need to create a developer account on Coinbase's platform.
          </p>
          <div className="bg-gray-700 rounded-lg p-4">
            <h4 className="font-medium text-white mb-2">Steps:</h4>
            <ol className="list-decimal list-inside space-y-2 text-gray-300 text-sm">
              <li>Go to <a href="https://cloud.coinbase.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">cloud.coinbase.com</a></li>
              <li>Click "Sign Up" or "Get Started"</li>
              <li>Use your existing Coinbase account or create a new one</li>
              <li>Complete the verification process</li>
            </ol>
          </div>
          <div className="flex items-center space-x-2 text-blue-400">
            <ExternalLink className="w-4 h-4" />
            <a 
              href="https://cloud.coinbase.com" 
              target="_blank" 
              rel="noopener noreferrer"
              className="hover:underline"
            >
              Open Coinbase Developer Platform
            </a>
          </div>
        </div>
      )
    },
    {
      id: 2,
      title: "Create API Key",
      description: "Generate your Advanced Trade API credentials",
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">
            Create an API key with the necessary permissions for trading and account access.
          </p>
          <div className="bg-gray-700 rounded-lg p-4">
            <h4 className="font-medium text-white mb-2">Steps:</h4>
            <ol className="list-decimal list-inside space-y-2 text-gray-300 text-sm">
              <li>Log into your Coinbase Developer Platform</li>
              <li>Navigate to "API Keys" section</li>
              <li>Click "Create API Key"</li>
              <li>Select "Advanced Trade" as the product</li>
              <li>Choose permissions: "view" and "trade" (if you want trading features)</li>
              <li>Add your IP address to the whitelist (optional but recommended)</li>
              <li>Click "Create API Key"</li>
            </ol>
          </div>
          <div className="bg-yellow-900/50 border border-yellow-500/50 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <AlertTriangle className="w-5 h-5 text-yellow-400 mt-0.5" />
              <div className="text-yellow-300 text-sm">
                <p className="font-medium">Important:</p>
                <p>Save your Private Key immediately! You won't be able to see it again.</p>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 3,
      title: "Configure Permissions",
      description: "Set up the right permissions for your API key",
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">
            Make sure your API key has the correct permissions for the features you want to use.
          </p>
          <div className="bg-gray-700 rounded-lg p-4">
            <h4 className="font-medium text-white mb-2">Required Permissions:</h4>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="text-gray-300 text-sm"><strong>wallet:accounts:read</strong> - View account balances</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-green-400" />
                <span className="text-gray-300 text-sm"><strong>wallet:transactions:read</strong> - View transaction history</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-blue-400" />
                <span className="text-gray-300 text-sm"><strong>wallet:trades:create</strong> - Place trades (optional)</span>
              </div>
              <div className="flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-blue-400" />
                <span className="text-gray-300 text-sm"><strong>wallet:orders:read</strong> - View orders (optional)</span>
              </div>
            </div>
          </div>
          <div className="bg-blue-900/50 border border-blue-500/50 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <Shield className="w-5 h-5 text-blue-400 mt-0.5" />
              <div className="text-blue-300 text-sm">
                <p className="font-medium">Security Tip:</p>
                <p>Only enable the permissions you actually need. You can always create additional API keys for different purposes.</p>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 4,
      title: "Copy Your Credentials",
      description: "Safely store your API key information",
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">
            You'll need two pieces of information from your API key:
          </p>
          <div className="space-y-3">
            <div className="bg-gray-700 rounded-lg p-4">
              <h4 className="font-medium text-white mb-2 flex items-center">
                <Key className="w-4 h-4 mr-2" />
                API Key Name
              </h4>
              <p className="text-gray-300 text-sm mb-2">
                This is the public identifier for your API key (starts with "organizations/...")
              </p>
              <div className="bg-gray-600 rounded p-2 font-mono text-sm text-gray-300">
                organizations/your-org-id/apiKeys/your-key-id
              </div>
            </div>
            
            <div className="bg-gray-700 rounded-lg p-4">
              <h4 className="font-medium text-white mb-2 flex items-center">
                <Shield className="w-4 h-4 mr-2" />
                Private Key
              </h4>
              <p className="text-gray-300 text-sm mb-2">
                This is the secret key used for signing requests (PEM format)
              </p>
              <div className="bg-gray-600 rounded p-2 font-mono text-xs text-gray-300 relative">
                <div className={showApiKey ? '' : 'filter blur-sm'}>
                  -----BEGIN PRIVATE KEY-----<br/>
                  MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg...<br/>
                  -----END PRIVATE KEY-----
                </div>
                <button
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute top-2 right-2 p-1 text-gray-400 hover:text-gray-300"
                >
                  {showApiKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>
          
          <div className="bg-red-900/50 border border-red-500/50 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5" />
              <div className="text-red-300 text-sm">
                <p className="font-medium">Security Warning:</p>
                <p>Never share your private key or commit it to version control. Store it securely and treat it like a password.</p>
              </div>
            </div>
          </div>
        </div>
      )
    },
    {
      id: 5,
      title: "Test Connection",
      description: "Verify your API key works correctly",
      content: (
        <div className="space-y-4">
          <p className="text-gray-300">
            Before using your API key in the dashboard, test it to make sure everything works.
          </p>
          <div className="bg-gray-700 rounded-lg p-4">
            <h4 className="font-medium text-white mb-2">Testing Steps:</h4>
            <ol className="list-decimal list-inside space-y-2 text-gray-300 text-sm">
              <li>Enter your API Key Name and Private Key in the connection form</li>
              <li>Click "Connect to Coinbase"</li>
              <li>Check for successful connection message</li>
              <li>Verify your account balances appear correctly</li>
              <li>Use the "Integration Demo" to run comprehensive tests</li>
            </ol>
          </div>
          <div className="bg-green-900/50 border border-green-500/50 rounded-lg p-3">
            <div className="flex items-start space-x-2">
              <CheckCircle className="w-5 h-5 text-green-400 mt-0.5" />
              <div className="text-green-300 text-sm">
                <p className="font-medium">Success!</p>
                <p>Once connected, your portfolio will automatically sync every 60 seconds with real-time balance updates.</p>
              </div>
            </div>
          </div>
        </div>
      )
    }
  ];

  const markStepComplete = (stepId) => {
    setCompletedSteps(prev => new Set([...prev, stepId]));
  };

  const isStepComplete = (stepId) => {
    return completedSteps.has(stepId);
  };

  const currentStepData = steps.find(step => step.id === currentStep);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gray-700 px-6 py-4 border-b border-gray-600">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white flex items-center">
              <BookOpen className="w-6 h-6 mr-2" />
              Coinbase Integration Setup Guide
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-300 text-2xl"
            >
              ×
            </button>
          </div>
        </div>

        <div className="flex h-[calc(90vh-80px)]">
          {/* Sidebar */}
          <div className="w-1/3 bg-gray-750 border-r border-gray-600 p-4 overflow-y-auto">
            <h3 className="text-lg font-medium text-white mb-4">Setup Steps</h3>
            <div className="space-y-2">
              {steps.map((step) => (
                <button
                  key={step.id}
                  onClick={() => setCurrentStep(step.id)}
                  className={`w-full text-left p-3 rounded-lg transition-colors ${
                    currentStep === step.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    {isStepComplete(step.id) ? (
                      <CheckCircle className="w-5 h-5 text-green-400" />
                    ) : (
                      <div className={`w-5 h-5 rounded-full border-2 ${
                        currentStep === step.id ? 'border-white' : 'border-gray-500'
                      }`}>
                        <span className="block w-full h-full rounded-full text-xs flex items-center justify-center">
                          {step.id}
                        </span>
                      </div>
                    )}
                    <div>
                      <div className="font-medium">{step.title}</div>
                      <div className="text-xs opacity-75">{step.description}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 p-6 overflow-y-auto">
            <div className="mb-6">
              <h3 className="text-2xl font-bold text-white mb-2">
                Step {currentStepData.id}: {currentStepData.title}
              </h3>
              <p className="text-gray-400">{currentStepData.description}</p>
            </div>

            <div className="mb-8">
              {currentStepData.content}
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between pt-6 border-t border-gray-600">
              <button
                onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
                disabled={currentStep === 1}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-500 transition-colors"
              >
                Previous
              </button>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => markStepComplete(currentStep)}
                  disabled={isStepComplete(currentStep)}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-green-500 transition-colors flex items-center"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {isStepComplete(currentStep) ? 'Completed' : 'Mark Complete'}
                </button>

                <button
                  onClick={() => setCurrentStep(Math.min(steps.length, currentStep + 1))}
                  disabled={currentStep === steps.length}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-500 transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CoinbaseSetupGuide;
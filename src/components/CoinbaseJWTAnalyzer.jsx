/**
 * Coinbase JWT Analyzer - Analyze JWT tokens for debugging
 */

import React, { useState } from 'react';
import { Play, CheckCircle, XCircle, RefreshCw, Eye } from 'lucide-react';

const CoinbaseJWTAnalyzer = () => {
  const [result, setResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  const credentials = {
    apiKey: 'organizations/6fec9167-f99d-4c96-97f4-9744a94fea8b/apiKeys/2705dfa7-6fd2-4aa8-abd3-d7e1778aa9dc',
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgsgGDgmP/D1CcO1VS
msMCOt9foP4I9SoSQ+v1++jIrtihRANCAAQ7RqPhY/KDYuOvP3pyBghDrIAai2Fp
oE4Wz41X4ATlAu5CKTDrccQSbF/nDrWq/9/+4boZ7odCfjlbMKYPakga
-----END PRIVATE KEY-----`
  };

  const decodeJWT = (token) => {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        throw new Error('Invalid JWT format');
      }

      const header = JSON.parse(atob(parts[0].replace(/-/g, '+').replace(/_/g, '/')));
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      
      return { header, payload, signature: parts[2] };
    } catch (error) {
      throw new Error(`JWT decode failed: ${error.message}`);
    }
  };

  const analyzeJWT = async () => {
    setIsRunning(true);
    setResult(null);

    try {
      console.log('🔍 Starting JWT Analysis...');

      // Step 1: Generate JWT
      console.log('📝 Generating JWT...');
      const { SignJWT, importPKCS8 } = await import('jose');
      
      const privateKey = await importPKCS8(credentials.privateKey, 'ES256');
      
      const now = Math.floor(Date.now() / 1000);
      const payload = {
        iss: 'cdp',
        nbf: now,
        exp: now + 120,
        sub: credentials.apiKey,
        uri: 'GET /api/v3/brokerage/accounts'
      };

      const jwt = await new SignJWT(payload)
        .setProtectedHeader({ 
          alg: 'ES256', 
          kid: credentials.apiKey,
          typ: 'JWT'
        })
        .sign(privateKey);

      console.log('✅ JWT generated successfully');

      // Step 2: Decode and analyze JWT
      console.log('🔍 Decoding JWT...');
      const decoded = decodeJWT(jwt);
      
      console.log('JWT Header:', decoded.header);
      console.log('JWT Payload:', decoded.payload);

      // Step 3: Validate JWT structure
      const validation = {
        hasCorrectParts: jwt.split('.').length === 3,
        hasCorrectAlgorithm: decoded.header.alg === 'ES256',
        hasCorrectType: decoded.header.typ === 'JWT',
        hasCorrectKid: decoded.header.kid === credentials.apiKey,
        hasCorrectIssuer: decoded.payload.iss === 'cdp',
        hasCorrectSubject: decoded.payload.sub === credentials.apiKey,
        hasCorrectUri: decoded.payload.uri === 'GET /api/v3/brokerage/accounts',
        hasValidTiming: decoded.payload.nbf <= now && decoded.payload.exp > now,
        timingDetails: {
          now: now,
          nbf: decoded.payload.nbf,
          exp: decoded.payload.exp,
          validFor: decoded.payload.exp - now
        }
      };

      // Step 4: Test with different URI formats
      console.log('🧪 Testing different URI formats...');
      const uriTests = [];
      
      const uriFormats = [
        'GET /api/v3/brokerage/accounts',
        'GET api/v3/brokerage/accounts',
        'GET /api/v3/brokerage/accounts/',
        'GET https://api.coinbase.com/api/v3/brokerage/accounts'
      ];

      for (const uri of uriFormats) {
        try {
          const testPayload = { ...payload, uri };
          const testJWT = await new SignJWT(testPayload)
            .setProtectedHeader({ 
              alg: 'ES256', 
              kid: credentials.apiKey,
              typ: 'JWT'
            })
            .sign(privateKey);

          uriTests.push({
            uri,
            success: true,
            jwt: testJWT.substring(0, 50) + '...',
            length: testJWT.length
          });
        } catch (error) {
          uriTests.push({
            uri,
            success: false,
            error: error.message
          });
        }
      }

      setResult({
        success: true,
        jwt: jwt,
        jwtLength: jwt.length,
        decoded: decoded,
        validation: validation,
        uriTests: uriTests,
        rawJWT: jwt
      });

    } catch (error) {
      console.error('❌ JWT Analysis failed:', error);
      setResult({
        success: false,
        error: error.message,
        stack: error.stack
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-800">
          Coinbase JWT Analyzer
        </h2>
        <button
          onClick={analyzeJWT}
          disabled={isRunning}
          className="bg-purple-600 text-white px-4 py-2 rounded-md hover:bg-purple-700 disabled:opacity-50 flex items-center"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Eye className="w-4 h-4 mr-2" />
              Analyze JWT
            </>
          )}
        </button>
      </div>

      <div className="mb-4 text-sm text-gray-600">
        <p>This tool will:</p>
        <ul className="list-disc list-inside mt-2 space-y-1">
          <li>Generate a JWT token using your credentials</li>
          <li>Decode and analyze the JWT structure</li>
          <li>Validate all JWT claims and headers</li>
          <li>Test different URI formats</li>
        </ul>
      </div>

      {result && (
        <div className={`border rounded-lg p-4 ${
          result.success 
            ? 'border-green-200 bg-green-50' 
            : 'border-red-200 bg-red-50'
        }`}>
          <div className="flex items-center mb-3">
            {result.success ? (
              <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600 mr-2" />
            )}
            <h3 className={`font-medium ${
              result.success ? 'text-green-800' : 'text-red-800'
            }`}>
              {result.success ? 'JWT Analysis Complete' : 'JWT Analysis Failed'}
            </h3>
          </div>

          {result.error && (
            <div className="mb-3">
              <p className="text-red-700 font-medium">Error:</p>
              <p className="text-red-600 text-sm font-mono">{result.error}</p>
            </div>
          )}

          {result.success && (
            <div className="space-y-4">
              {/* JWT Info */}
              <div>
                <h4 className="font-medium text-gray-700 mb-2">JWT Information:</h4>
                <div className="bg-gray-100 rounded p-3 text-sm">
                  <p><strong>Length:</strong> {result.jwtLength} characters</p>
                  <p><strong>Parts:</strong> {result.jwt.split('.').length}</p>
                </div>
              </div>

              {/* Decoded JWT */}
              <div>
                <h4 className="font-medium text-gray-700 mb-2">Decoded JWT:</h4>
                <div className="bg-gray-100 rounded p-3 text-sm font-mono max-h-40 overflow-auto">
                  <div className="mb-2">
                    <strong>Header:</strong>
                    <pre>{JSON.stringify(result.decoded.header, null, 2)}</pre>
                  </div>
                  <div className="mb-2">
                    <strong>Payload:</strong>
                    <pre>{JSON.stringify(result.decoded.payload, null, 2)}</pre>
                  </div>
                  <div>
                    <strong>Signature:</strong> {result.decoded.signature.substring(0, 20)}...
                  </div>
                </div>
              </div>

              {/* Validation Results */}
              <div>
                <h4 className="font-medium text-gray-700 mb-2">Validation Results:</h4>
                <div className="bg-gray-100 rounded p-3 text-sm">
                  {Object.entries(result.validation).map(([key, value]) => (
                    <div key={key} className="flex items-center mb-1">
                      {typeof value === 'boolean' ? (
                        <>
                          {value ? (
                            <CheckCircle className="w-3 h-3 text-green-600 mr-2" />
                          ) : (
                            <XCircle className="w-3 h-3 text-red-600 mr-2" />
                          )}
                          <span className={value ? 'text-green-700' : 'text-red-700'}>
                            {key}: {value.toString()}
                          </span>
                        </>
                      ) : (
                        <span className="text-gray-700">
                          {key}: {JSON.stringify(value)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* URI Tests */}
              <div>
                <h4 className="font-medium text-gray-700 mb-2">URI Format Tests:</h4>
                <div className="bg-gray-100 rounded p-3 text-sm">
                  {result.uriTests.map((test, index) => (
                    <div key={index} className="flex items-center mb-1">
                      {test.success ? (
                        <CheckCircle className="w-3 h-3 text-green-600 mr-2" />
                      ) : (
                        <XCircle className="w-3 h-3 text-red-600 mr-2" />
                      )}
                      <span className={test.success ? 'text-green-700' : 'text-red-700'}>
                        {test.uri} - {test.success ? 'OK' : test.error}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Raw JWT */}
              <div>
                <h4 className="font-medium text-gray-700 mb-2">Raw JWT (for testing):</h4>
                <div className="bg-gray-100 rounded p-3 text-xs font-mono break-all">
                  {result.rawJWT}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CoinbaseJWTAnalyzer;
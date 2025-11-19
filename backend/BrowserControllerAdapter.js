/**
 * Browser Controller Adapter
 * Allows switching between Puppeteer and Custom Browser Controller
 * Use this to switch implementations without changing server code
 */

import { CustomBrowserController } from './CustomBrowserController.js';
// import { PuppeteerBotController } from './PuppeteerBotController.js'; // Original

export class BrowserControllerAdapter {
  static create(options = {}) {
    // Switch between implementations here
    const useCustomBrowser = process.env.USE_CUSTOM_BROWSER === 'true' || options.useCustomBrowser;

    if (useCustomBrowser) {
      console.log('\n🎯 Using CUSTOM BROWSER CONTROLLER (Full System Access)');
      return new CustomBrowserController(options);
    } else {
      console.log('\n🎯 Using PUPPETEER BROWSER CONTROLLER (Legacy)');
      // Return PuppeteerBotController if needed
      // return new PuppeteerBotController(options);
      return new CustomBrowserController(options); // Default to custom
    }
  }
}

export { CustomBrowserController };

export default BrowserControllerAdapter;
document.addEventListener('DOMContentLoaded', () => {
    const extractBtn = document.getElementById('extractBtn');
    const copyBtn = document.getElementById('copyBtn');
    const output = document.getElementById('output');
    const status = document.getElementById('status');
  
    // Button to trigger extraction
    extractBtn.addEventListener('click', async () => {
      status.textContent = "Extracting...";
      
      // Get the current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
      // Inject the content script function
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      }, () => {
        // Send a message to the injected script to start scraping
        chrome.tabs.sendMessage(tab.id, { action: "scrape_chat" }, (response) => {
          if (chrome.runtime.lastError) {
            status.textContent = "Error: Could not connect to page.";
            output.value = "Please refresh the page and try again.";
          } else if (response && response.success) {
            output.value = response.data;
            status.textContent = `Extracted ${response.messageCount} messages.`;
            copyBtn.style.display = 'block';
          } else {
            status.textContent = "Failed to extract. Unsupported site?";
            output.value = response ? response.error : "Unknown error.";
          }
        });
      });
    });
  
    // Button to copy text
    copyBtn.addEventListener('click', () => {
      output.select();
      document.execCommand('copy');
      const originalText = copyBtn.textContent;
      copyBtn.textContent = "Copied!";
      setTimeout(() => copyBtn.textContent = originalText, 1500);
    });
  });
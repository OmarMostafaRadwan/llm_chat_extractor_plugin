// This script runs inside the web page itself
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "scrape_chat") {
    try {
      const result = scrapePage();
      sendResponse({ success: true, data: result.text, messageCount: result.count });
    } catch (e) {
      sendResponse({ success: false, error: e.message });
    }
  }
});

function scrapePage() {
  const hostname = window.location.hostname;
  let formattedChat = "";
  let count = 0;
  let lastText = ""; // To prevent duplicate messages

  if (hostname.includes('chatgpt.com') || hostname.includes('openai.com')) {
    // --- ChatGPT Strategy ---
    // Select all conversation turns (both user and assistant)
    // Shared links and main chat often use data-testid like "conversation-turn-3"
    // Inside them, we look for specific role indicators.
    
    const turns = document.querySelectorAll('[data-testid^="conversation-turn-"]');

    if (turns.length > 0) {
      turns.forEach(turn => {
        let role = "AI";
        // Check if this turn has a user avatar or specific user attribute
        // Method 1: Check for explicit role attribute
        const roleMsg = turn.querySelector('[data-message-author-role]');
        if (roleMsg) {
          role = roleMsg.getAttribute('data-message-author-role') === 'user' ? 'User' : 'AI';
        } 
        // Method 2: Fallback for shared links (sometimes they lack the role attr on the wrapper)
        // User bubbles often have a different background or specific classes, but looking for the "You" avatar is risky.
        // Let's rely on the roleMsg selector inside the turn.
        
        // Extract text
        const textElement = turn.querySelector('.markdown') || turn.querySelector('[data-message-author-role]');
        if (textElement) {
            let text = textElement.innerText.trim();
            
            // Deduplication
            if (text === lastText) return;
            lastText = text;

            formattedChat += `${role}: ${text}\n\n--------------------------------------------------\n\n`;
            count++;
        }
      });
    } else {
      // Fallback for older/different layouts
      const messages = document.querySelectorAll('[data-message-author-role]');
      messages.forEach(msg => {
        const role = msg.getAttribute('data-message-author-role') === 'user' ? 'User' : 'AI';
        const text = msg.innerText.replace(/\n\n+/g, '\n').trim();
        
        if (text === lastText) return;
        lastText = text;

        formattedChat += `${role}: ${text}\n\n--------------------------------------------------\n\n`;
        count++;
      });
    }

  } else if (hostname.includes('google.com')) {
    // --- Gemini Strategy ---
    // Gemini uses specific custom tags in many views: <user-query> and <model-response>
    
    // Select both types of containers in order of appearance
    const allMessages = document.querySelectorAll('user-query, model-response, .user-query, .model-response');

    if (allMessages.length > 0) {
       allMessages.forEach(msg => {
         let role = "AI";
         const tagName = msg.tagName.toLowerCase();
         
         // Strict check for User
         if (tagName === 'user-query' || msg.classList.contains('user-query')) {
           role = "User";
         }
         
         // Clean up text: Gemini often includes "Show drafts" or hidden metadata in innerText.
         // We try to find the actual content paragraph if possible.
         let text = msg.innerText.trim();
         
         // Attempt to find a cleaner text container inside
         const contentDiv = msg.querySelector('.message-content') || msg.querySelector('[data-test-id="user-query-text"]');
         if (contentDiv) {
             text = contentDiv.innerText.trim();
         }

         if (!text || text === lastText) return;
         lastText = text;

         formattedChat += `${role}: ${text}\n\n--------------------------------------------------\n\n`;
         count++;
       });
    } else {
      // Fallback: Dump Main Content if structure is unrecognized
      const main = document.querySelector('main');
      if (main) {
        formattedChat = "Gemini Structure Unrecognized (Google changed the layout). Dumping Text:\n\n" + main.innerText;
        count = 1;
      }
    }

  } else {
    throw new Error("Site not supported. Please use on ChatGPT or Gemini.");
  }

  return { text: formattedChat, count: count };
}
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message['flag'] == 'openTable') {
    const senderWindowId = sender && sender.tab && typeof sender.tab.windowId === 'number'
      ? sender.tab.windowId
      : undefined;
    const queryInfo = senderWindowId !== undefined
      ? { windowId: senderWindowId }
      : { currentWindow: true };
    chrome.tabs.query(queryInfo, tabs => {
      // console.log(tabs)
      // console.log(message);
      const targetWindowId = senderWindowId !== undefined
        ? senderWindowId
        : (tabs[0] && typeof tabs[0].windowId === 'number' ? tabs[0].windowId : undefined);
      const createTab = (props) => {
        if (targetWindowId !== undefined) {
          props.windowId = targetWindowId;
        }
        chrome.tabs.create(props);
      };
      if (typeof message['url'] == "string") {
        for (const tab of tabs.reverse()) {
          if (tab.hasOwnProperty("openerTabId") || tab.active == true) {
            createTab({index: tab.index + 1, url: message['url'], openerTabId: tab.id, active: message['active']});
            return;
          }
        }
      } else {
        for (const tab of tabs.reverse()) {
          if (tab.hasOwnProperty("openerTabId") || tab.active == true) {
            for (const i in message['url']){
              if (message['active'] == true){
                if (i == 0){
                  createTab({ index: tab.index + Number(i) + 1, url: message['url'][i]['url'], openerTabId: tab.id, active: message['active'] });
                } else {
                  createTab({ index: tab.index + Number(i) + 1, url: message['url'][i]['url'], openerTabId: tab.id, active: false });
                }
              } else {
                createTab({ index: tab.index + Number(i) + 1, url: message['url'][i]['url'], openerTabId: tab.id, active: message['active'] });
              }
            }
            return;
          }
        }
      }
    });
  } else if (message['flag'] == 'download') {
    chrome.downloads.download({
      url: message['url'],
      saveAs: message['saveAs']
    },function(downloadId) {
        console.log(downloadId);
    });
  }
  sendResponse({status: 'ok'});
});

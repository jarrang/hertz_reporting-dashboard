// Native dialogues normally restore focus. Keep a fallback for browsers
// that leave keyboard users on the hidden Close button or the document.
let reportOpener = null;

function openReportDialog() {
  reportOpener = document.activeElement;
  $('dialog').showModal();
}

function bindReportDialog() {
  const dialog = $('dialog');
  function restoreFocus() {
    if (dialog.open) return;
    const opener = reportOpener;
    reportOpener = null;
    if (!opener?.isConnected || opener === document.body) return;
    if (document.activeElement === document.body || dialog.contains(document.activeElement)) {
      opener.focus({preventScroll: true});
    }
  }
  // The native close event also covers Escape. A button click can return
  // focus immediately without waiting for a later browser event.
  dialog.addEventListener('close', restoreFocus);
  $('close-dialog').addEventListener('click', () => {
    dialog.close();
    restoreFocus();
  });
}

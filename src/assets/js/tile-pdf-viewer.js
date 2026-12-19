const viewer = document.querySelector("[data-pdf-viewer]");

if (viewer) {
  const canvas = viewer.querySelector("[data-pdf-canvas]");
  const context = canvas.getContext("2d");
  const status = viewer.querySelector("[data-pdf-status]");
  const pageInput = viewer.querySelector("[data-page-number]");
  const pageCount = viewer.querySelector("[data-page-count]");
  const zoomLabel = viewer.querySelector("[data-zoom-label]");
  const previousButton = viewer.querySelector("[data-page-prev]");
  const nextButton = viewer.querySelector("[data-page-next]");
  let pdf;
  let pageNumber = 1;
  let zoom = 1;
  let renderTask;

  const renderPage = async () => {
    if (!pdf) return;
    renderTask?.cancel();
    status.textContent = `Rendering page ${pageNumber}…`;
    pageInput.value = pageNumber;
    previousButton.disabled = pageNumber <= 1;
    nextButton.disabled = pageNumber >= pdf.numPages;

    try {
      const page = await pdf.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const availableWidth = Math.max(240, canvas.parentElement.clientWidth - 32);
      const scale = Math.min(availableWidth / baseViewport.width, 2) * zoom;
      const viewport = page.getViewport({ scale });
      const outputScale = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      renderTask = page.render({
        canvasContext: context,
        viewport,
        transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null,
      });
      await renderTask.promise;
      status.textContent = `Page ${pageNumber} of ${pdf.numPages}`;
      zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    } catch (error) {
      if (error?.name !== "RenderingCancelledException") {
        status.textContent = "This page could not be rendered. Try opening the original PDF in a new tab.";
      }
    }
  };

  const moveToPage = (value) => {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && pdf) {
      pageNumber = Math.max(1, Math.min(pdf.numPages, parsed));
      renderPage();
    }
  };

  viewer.querySelector("[data-page-prev]").addEventListener("click", () => moveToPage(pageNumber - 1));
  viewer.querySelector("[data-page-next]").addEventListener("click", () => moveToPage(pageNumber + 1));
  pageInput.addEventListener("change", () => moveToPage(pageInput.value));
  viewer.querySelector("[data-zoom-out]").addEventListener("click", () => {
    zoom = Math.max(0.5, zoom - 0.1);
    renderPage();
  });
  viewer.querySelector("[data-zoom-in]").addEventListener("click", () => {
    zoom = Math.min(2, zoom + 0.1);
    renderPage();
  });

  const resizeObserver = new ResizeObserver(() => renderPage());
  resizeObserver.observe(canvas.parentElement);

  const pdfModuleUrl = new URL("../vendor/pdfjs/pdf.mjs", import.meta.url);
  import(pdfModuleUrl.href)
    .then(({ getDocument, GlobalWorkerOptions }) => {
      GlobalWorkerOptions.workerSrc = new URL("../vendor/pdfjs/pdf.worker.mjs", import.meta.url).href;
      const loadingTask = getDocument({ url: viewer.dataset.pdfUrl });
      loadingTask.onProgress = ({ loaded, total }) => {
        if (total) status.textContent = `Loading catalog… ${Math.round((loaded / total) * 100)}%`;
      };
      return loadingTask.promise;
    })
    .then((document) => {
      pdf = document;
      pageCount.textContent = pdf.numPages;
      pageInput.max = pdf.numPages;
      renderPage();
    })
    .catch(() => {
      status.textContent = "The catalog could not be loaded. It may be temporarily unavailable from Daltile. Try opening the original PDF in a new tab.";
    });
}

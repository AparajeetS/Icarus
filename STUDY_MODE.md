# Study Mode deployment

Study Mode adds source-linked flashcards to ICARUS. A student uploads a PDF,
LaTex file, or text file; the browser retains the document and creates page-level
source chunks. Native PDF text is read locally. Only scanned pages are sent to OCR.
The card generator receives the extracted text, then every returned card must name
the source chunk that supports it. Revealing an answer exposes the exact passage and
the source PDF page.

## Architecture

```
Browser (GitHub Pages) ──> Vercel study gateway ──> managed GPU endpoint
       │                              │                    │
       │                              │                    └─ Unlimited-OCR
       │                              └─> managed text model for flashcards
       └─ keeps original PDF + local flashcard copy
```

The browser never receives a provider key. The gateway only sends image data to OCR
when the PDF has no usable text layer; it sends text chunks to the card model.

## 1. Deploy the gateway

1. Import this repository into Vercel (or deploy `api/study.js` in another Node
   serverless runtime).
2. Add the environment values from `.env.example` in the deployment settings.
3. Deploy and note the deployment URL, for example `https://icarus-study.vercel.app`.
4. Put that public URL in `icarus-config.js`:

   ```js
   window.ICARUS_CONFIG = { studyApiBase: "https://icarus-study.vercel.app" };
   ```

5. Commit that configuration to the GitHub Pages branch. It contains no secret.

## 2. Connect Unlimited-OCR on a managed GPU endpoint

Unlimited-OCR itself is open-weight software, not a currently hosted inference API.
Deploy its documented OpenAI-compatible vLLM/SGLang service to a managed GPU provider
such as RunPod, then set the service's public `/v1` URL as `OCR_BASE_URL` in Vercel.
Set `OCR_API_KEY` to the provider's private access token and `OCR_MODEL=Unlimited-OCR`.

The endpoint must accept `POST /v1/chat/completions` with image URLs. ICARUS sends the
model's documented `images_config.image_mode="gundam"` and no-repeat n-gram parameters.
If the provider needs a different request envelope, adapt only `ocr()` in
`api/study.js`; the browser contract remains unchanged.

## 3. Choose the flashcard writer

Set `STUDY_LLM_BASE_URL`, `STUDY_LLM_API_KEY`, and `STUDY_LLM_MODEL` to a managed,
OpenAI-compatible text model. The gateway requests strict JSON and rejects any card
that cannot be tied to a source chunk.

## Production safeguards

- Set `ALLOWED_ORIGIN` to the exact GitHub Pages site.
- Put authentication and per-user rate limits in front of the Vercel endpoint before
  opening Study Mode publicly. OCR and text generation both incur usage cost.
- Keep a small document-size/page-count limit at the edge. The browser currently
  downscales only scanned pages before sending them to the gateway.
- Do not make study cards appear factual unless the user can inspect their source link.

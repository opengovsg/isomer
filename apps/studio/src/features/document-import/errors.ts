import { DOCUMENT_TOO_LONG_MESSAGE } from "~/schemas/ai"

const MESSAGES = {
  wrongType:
    "Upload a .docx or PDF file. If you have a .doc file, save it as .docx and try again.",
  noText:
    "We couldn't find any selectable text in this file. It may be a scan. Try the original Word document instead.",
  tooLong: DOCUMENT_TOO_LONG_MESSAGE,
  cannotOpen:
    "We couldn't open this file. Check that it isn't password-protected, then try again.",
}

export class DocumentError extends Error {
  constructor(readonly reason: keyof typeof MESSAGES) {
    super(MESSAGES[reason])
    this.name = "DocumentError"
  }
}

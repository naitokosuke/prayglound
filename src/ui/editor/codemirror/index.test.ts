// @vitest-environment jsdom
import { editorContract } from "../contract.ts";
import { createCodeMirrorEditor } from "./index.ts";

editorContract(createCodeMirrorEditor);

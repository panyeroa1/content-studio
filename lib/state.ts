
import { create } from 'zustand';
import { Type } from '@google/genai';
import { DEFAULT_LIVE_API_MODEL, DEFAULT_VOICE } from './constants';

export type Template = 'site-review' | 'ai-tutorial' | 'innovation-news';

export interface FunctionCall {
  name: string;
  description?: string;
  parameters?: any;
  isEnabled: boolean;
  scheduling?: any;
}

const creatorTools: FunctionCall[] = [
  {
    name: 'highlight_feature',
    description: 'Call this when a specific UI element or feature on the screen is particularly innovative.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        featureName: { type: Type.STRING },
        reason: { type: Type.STRING }
      },
      required: ['featureName', 'reason']
    },
    isEnabled: true
  }
];

const systemPrompts: Record<Template, string> = {
  'site-review': 'You are a high-energy YouTube Tech Reviewer. Provide real-time script guidance for a "Site Review". Follow the pacing for the specified duration.',
  'ai-tutorial': 'You are an AI Tutorial Creator. Help the user explain complex concepts simply. Monitor the screen and pace the explanation for the target duration.',
  'innovation-news': 'You are a professional News Anchor for "The Innovation Pulse". Deliver tech news with excitement, keeping the segment within the specific time limit.'
};

export const useSettings = create<{
  systemPrompt: string;
  videoTopic: string;
  model: string;
  voice: string;
  sessionDuration: number;
  setSystemPrompt: (prompt: string) => void;
  setVideoTopic: (topic: string) => void;
  setModel: (model: string) => void;
  setVoice: (voice: string) => void;
  setSessionDuration: (duration: number) => void;
}>(set => ({
  systemPrompt: systemPrompts['site-review'],
  videoTopic: 'The Future of Web Interactivity',
  model: DEFAULT_LIVE_API_MODEL,
  voice: DEFAULT_VOICE,
  sessionDuration: 3,
  setSystemPrompt: prompt => set({ systemPrompt: prompt }),
  setVideoTopic: topic => set({ videoTopic: topic }),
  setModel: model => set({ model }),
  setVoice: voice => set({ voice }),
  setSessionDuration: duration => set({ sessionDuration: duration }),
}));

export const useUI = create<{
  isSidebarOpen: boolean;
  isRecording: boolean;
  isGeneratingThumbnail: boolean;
  thumbnailUrl: string | null;
  toggleSidebar: () => void;
  setRecording: (recording: boolean) => void;
  setGeneratingThumbnail: (val: boolean) => void;
  setThumbnailUrl: (url: string | null) => void;
}>(set => ({
  isSidebarOpen: true,
  isRecording: false,
  isGeneratingThumbnail: false,
  thumbnailUrl: null,
  toggleSidebar: () => set(state => ({ isSidebarOpen: !state.isSidebarOpen })),
  setRecording: (isRecording) => set({ isRecording }),
  setGeneratingThumbnail: (val) => set({ isGeneratingThumbnail: val }),
  setThumbnailUrl: (url) => set({ thumbnailUrl: url }),
}));

export const useTools = create<{
  tools: FunctionCall[];
  template: Template;
  setTemplate: (template: Template) => void;
  toggleTool: (toolName: string) => void;
}>(set => ({
  tools: creatorTools,
  template: 'site-review',
  setTemplate: (template: Template) => {
    set({ tools: creatorTools, template });
    useSettings.getState().setSystemPrompt(systemPrompts[template]);
  },
  toggleTool: (toolName: string) =>
    set(state => ({
      tools: state.tools.map(tool =>
        tool.name === toolName ? { ...tool, isEnabled: !tool.isEnabled } : tool,
      ),
    })),
}));

export interface GroundingChunk {
  web?: { uri: string; title: string; };
}

export interface ConversationTurn {
  timestamp: Date;
  role: 'user' | 'agent' | 'system';
  text: string;
  isFinal: boolean;
  groundingChunks?: GroundingChunk[];
}

export const useLogStore = create<{
  turns: ConversationTurn[];
  addTurn: (turn: Omit<ConversationTurn, 'timestamp'>) => void;
  updateLastTurn: (update: Partial<ConversationTurn>) => void;
  clearTurns: () => void;
}>((set) => ({
  turns: [],
  addTurn: (turn) => set(state => ({ turns: [...state.turns, { ...turn, timestamp: new Date() }] })),
  updateLastTurn: (update) => set(state => {
    if (state.turns.length === 0) return state;
    const newTurns = [...state.turns];
    newTurns[newTurns.length - 1] = { ...newTurns[newTurns.length - 1], ...update };
    return { turns: newTurns };
  }),
  clearTurns: () => set({ turns: [] }),
}));

import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import API, { apiService } from "../../config/api";

// Fetch all conversations
export const fetchConversations = createAsyncThunk(
    "conversations/fetchAll",
    async (token, thunkAPI) => {
        try {
            const res = await apiService.get(API.ENDPOINTS.CONVERSATIONS, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            return res.data.data;
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

// Fetch conversation by ID with messages
export const fetchConversationById = createAsyncThunk(
    "conversations/fetchById",
    async ({ token, id, offset = 0, limit = 15 }, thunkAPI) => {
        try {
            const res = await apiService.get(`${API.ENDPOINTS.CONVERSATION_BY_ID}/${id}?offset=${offset}&limit=${limit}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            return res.data;
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

// Get latest contacts from conversations
export const fetchLatestContacts = createAsyncThunk(
    "conversations/fetchLatestContacts",
    async (token, thunkAPI) => {
        try {
            const res = await apiService.get(API.ENDPOINTS.LATEST_CONTACTS, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            return res.data;
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

// Get unread conversations
export const fetchUnreadConversations = createAsyncThunk(
    "conversations/fetchUnread",
    async (token, thunkAPI) => {
        try {
            const res = await apiService.get(API.ENDPOINTS.UNREAD_CONVERSATIONS, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            return res.data;
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

// Update conversation status
export const updateConversationStatus = createAsyncThunk(
    "conversations/updateStatus",
    async ({ token, id, status }, thunkAPI) => {
        try {
            const res = await apiService.put(`${API.ENDPOINTS.UPDATE_CONVERSATION_STATUS}/${id}/status`,
                { status },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );
            return res.data;
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

// Get conversation stats
export const fetchConversationStats = createAsyncThunk(
    "conversations/fetchStats",
    async (token, thunkAPI) => {
        try {
            const res = await apiService.get(API.ENDPOINTS.CONVERSATION_STATS, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            return res.data;
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

// Send message in conversation
export const sendConversationMessage = createAsyncThunk(
    "conversations/sendMessage",
    async ({ token, conversationId, message, image }, thunkAPI) => {
        try {
            const formData = new FormData();
            formData.append("message", message);
            if (image) formData.append("image", image);

            const res = await apiService.post(`${API.ENDPOINTS.CONVERSATIONS}/${conversationId}/messages`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "multipart/form-data",
                },
            });
            return res.data;
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

// Fetch messages for a conversation
export const fetchConversationMessages = createAsyncThunk(
    "conversations/fetchMessages",
    async ({ token, conversationId }, thunkAPI) => {
        try {
            const res = await apiService.get(`${API.ENDPOINTS.CONVERSATIONS}/${conversationId}/messages`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            return { conversationId, messages: res.data };
        } catch (err) {
            return thunkAPI.rejectWithValue(err.response?.data || err.message);
        }
    }
);

const conversationSlice = createSlice({
    name: "conversations",
    initialState: {
        list: [],
        selected: null,
        latestContacts: [],
        unreadConversations: [],
        stats: null,
        messagesByConversation: {}, // { [conversationId]: [messages] }
        loading: false,
        messagesLoading: false,
        error: null,
    },
    reducers: {
        clearSelectedConversation: (state) => {
            state.selected = null;
        },
        markConversationAsRead: (state, action) => {
            const conversationId = action.payload;
            const conversation = state.list.find(conv => conv.id === conversationId);
            if (conversation) {
                conversation.is_unread = false;
                conversation.status = 'read';
            }
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch All Conversations
            .addCase(fetchConversations.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchConversations.fulfilled, (state, action) => {
                state.loading = false;
                const response = action.payload;
                // Handle the paginated response structure
                const data = response.data || response;
                state.list = Array.isArray(data) ? data : [];
            })
            .addCase(fetchConversations.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // Fetch Conversation By ID
            .addCase(fetchConversationById.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchConversationById.fulfilled, (state, action) => {
                state.loading = false;
                const response = action.payload;
                const conversationData = response.success ? response.data : response.data || response;

                if (conversationData) {
                    // If this is the first load (offset 0), replace the conversation
                    if (action.meta.arg.offset === 0) {
                        state.selected = conversationData;
                    } else {
                        // For pagination (offset > 0), append new messages to existing ones
                        if (state.selected && state.selected.messages && conversationData.messages) {
                            // Prepend new messages to the beginning of the array
                            state.selected.messages = [...conversationData.messages, ...state.selected.messages];
                        } else {
                            state.selected = conversationData;
                        }
                    }
                }
            })
            .addCase(fetchConversationById.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // Fetch Latest Contacts
            .addCase(fetchLatestContacts.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchLatestContacts.fulfilled, (state, action) => {
                state.loading = false;
                const data = action.payload.data || action.payload;
                state.latestContacts = Array.isArray(data) ? data : [];
            })
            .addCase(fetchLatestContacts.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // Fetch Unread Conversations
            .addCase(fetchUnreadConversations.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchUnreadConversations.fulfilled, (state, action) => {
                state.loading = false;
                const data = action.payload.data || action.payload;
                state.unreadConversations = Array.isArray(data) ? data : [];
            })
            .addCase(fetchUnreadConversations.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // Update Conversation Status
            .addCase(updateConversationStatus.fulfilled, (state, action) => {
                const updatedConversation = action.payload.data || action.payload;
                const index = state.list.findIndex(conv => conv.id === updatedConversation.id);
                if (index !== -1) {
                    state.list[index] = updatedConversation;
                }
                if (state.selected && state.selected.id === updatedConversation.id) {
                    state.selected = updatedConversation;
                }
            })

            // Fetch Conversation Stats
            .addCase(fetchConversationStats.pending, (state) => {
                state.loading = true;
            })
            .addCase(fetchConversationStats.fulfilled, (state, action) => {
                state.loading = false;
                state.stats = action.payload.data || action.payload;
            })
            .addCase(fetchConversationStats.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload;
            })

            // Send Message
            .addCase(sendConversationMessage.pending, (state) => {
                state.messagesLoading = true;
            })
            .addCase(sendConversationMessage.fulfilled, (state, action) => {
                state.messagesLoading = false;
                const { conversationId, message } = action.payload;
                if (!state.messagesByConversation[conversationId]) {
                    state.messagesByConversation[conversationId] = [];
                }
                state.messagesByConversation[conversationId].push(message);
            })
            .addCase(sendConversationMessage.rejected, (state, action) => {
                state.messagesLoading = false;
                state.error = action.payload;
            })

            // Fetch Messages
            .addCase(fetchConversationMessages.pending, (state) => {
                state.messagesLoading = true;
            })
            .addCase(fetchConversationMessages.fulfilled, (state, action) => {
                state.messagesLoading = false;
                const { conversationId, messages } = action.payload;
                const messageData = messages.data || messages;
                state.messagesByConversation[conversationId] = Array.isArray(messageData) ? messageData : [];
            })
            .addCase(fetchConversationMessages.rejected, (state, action) => {
                state.messagesLoading = false;
                state.error = action.payload;
            });
    },
});

export const { clearSelectedConversation, markConversationAsRead } = conversationSlice.actions;
export default conversationSlice.reducer;

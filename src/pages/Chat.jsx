import React, { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Send,
  MoreVertical,
  Search,
  Image,
  CheckCircle,
  Clock,
  XCircle,
  Phone,
  Mail,
  Tag,
  Users,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchConversations,
  fetchLatestContacts,
  // fetchUnreadConversations,
  // fetchConversationMessages,
  fetchConversationById,
  sendConversationMessage,
  updateConversationStatus,
  // fetchConversationStats,
  markConversationAsRead,
} from "../features/conversations/conversationSlice";
import { BaseLoading } from "../components/BaseLoading";

export const Chat = () => {
  const messagesEndRef = useRef(null);
  const [newMessage, setNewMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedImage, setSelectedImage] = useState(null);
  const [isContactListOpen, setIsContactListOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [isScrolling, setIsScrolling] = useState(false);
  const [hasTriggeredBottomApi, setHasTriggeredBottomApi] = useState(false);
  const scrollAreaRef = useRef(null);
  const scrollTimeoutRef = useRef(null);

  const token = localStorage.getItem("token");
  const dispatch = useDispatch();

  const {
    list: conversations = [],
    latestContacts = [],
    unreadConversations = [],
    stats = null,
    messagesByConversation = {},
    selected: selectedConversationDetails = null,
    loading: conversationsLoading,
    messagesLoading,
  } = useSelector((state) => state.conversations);

  // Temporary flag to disable scroll-related functionality
  const SCROLL_FEATURES_ENABLED = false;

  // Get messages for selected conversation - use detailed conversation data if available
  const messages =
    selectedConversationDetails?.messages ||
    (selectedContact ? messagesByConversation[selectedContact.id] || [] : []);

  // Scroll to bottom
  const scrollToBottom = () =>
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  useEffect(() => {
    if (!SCROLL_FEATURES_ENABLED) return;
    scrollToBottom();
  }, [messages]);

  // Load conversations and stats on mount
  useEffect(() => {
    if (token) {
      dispatch(fetchConversations(token));
      dispatch(fetchLatestContacts(token));
      // dispatch(fetchUnreadConversations(token));
      // dispatch(fetchConversationStats(token));
    }
  }, [token, dispatch]);

  // No default contact selection - user must click to select

  // Handle initial loading completion
  useEffect(() => {
    if (conversationsLoading === false && isInitialLoad) {
      setIsInitialLoad(false);
    }
  }, [conversationsLoading, isInitialLoad]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  // Reset bottom trigger when conversation changes
  useEffect(() => {
    setHasTriggeredBottomApi(false);
  }, [selectedContact?.id]);

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleSendMessage = () => {
    if (!selectedContact) return;

    dispatch(
      sendConversationMessage({
        token,
        conversationId: selectedContact.id,
        message: newMessage,
        image: selectedImage,
      })
    );

    setNewMessage("");
    setSelectedImage(null);
  };

  const toggleContactList = () => setIsContactListOpen(!isContactListOpen);

  const handleStatusUpdate = (status) => {
    if (selectedContact) {
      dispatch(
        updateConversationStatus({ token, id: selectedContact.id, status })
      );
    }
  };

  // Load more messages when scrolling to top
  const loadMoreMessages = async () => {
    if (!selectedContact || isLoadingMore || !hasMoreMessages) return;

    setIsLoadingMore(true);
    const newOffset = currentOffset + 1;

    try {
      const result = await dispatch(
        fetchConversationById({
          token,
          id: selectedContact.id,
          offset: newOffset,
          limit: 15,
        })
      ).unwrap();

      if (result?.data?.messages?.length < 15) {
        setHasMoreMessages(false);
      }

      setCurrentOffset(newOffset);
    } catch (error) {
      console.error("Error loading more messages:", error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Handle scroll to top for pagination and hide content while scrolling
  const handleScroll = (event) => {
    const { scrollTop, scrollHeight, clientHeight } = event.target;

    // Show scrolling state
    setIsScrolling(true);

    // Clear existing timeout
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    // Hide scrolling state after 150ms of no scrolling
    scrollTimeoutRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 150);

    // Load more messages when scrolled to top
    if (scrollTop === 0 && hasMoreMessages && !isLoadingMore) {
      loadMoreMessages();
    }

    // Trigger API once when near bottom (e.g., refresh latest messages)
    const nearBottomThreshold = 12; // px
    const isNearBottom =
      scrollHeight - scrollTop - clientHeight <= nearBottomThreshold;
    if (
      isNearBottom &&
      selectedContact &&
      !hasTriggeredBottomApi &&
      !isLoadingMore
    ) {
      setHasTriggeredBottomApi(true);
      dispatch(
        fetchConversationById({
          token,
          id: selectedContact.id,
          offset: 0,
          limit: 15,
        })
      );
    }
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "sent":
        return <span className="text-xs">✓</span>;
      case "delivered":
        return <span className="text-xs">✓✓</span>;
      case "read":
        return <span className="text-xs text-blue-200">✓✓</span>;
      default:
        return null;
    }
  };

  const filteredContacts = Array.isArray(conversations)
    ? conversations.filter(
        (c) =>
          c.contact_details?.name
            ?.toLowerCase()
            .includes(searchQuery.toLowerCase()) ||
          c.phone_number?.includes(searchQuery) ||
          c.contact_name?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  // Show loading only on initial page load
  if (isInitialLoad && conversationsLoading) {
    return <BaseLoading message="Loading conversations..." />;
  }

  return (
    <div className="h-full bg-gradient-subtle">
      <div className="h-full max-w-7xl mx-auto sm:px-4">
        <div className="flex flex-col lg:flex-row h-[calc(100vh-180px)] gap-2 lg:gap-4">
          {/* Contacts Sidebar */}
          <div
            className={`${
              isContactListOpen ? "block" : "hidden"
            } lg:block lg:basis-1/3 transition-transform duration-300 ease-in-out absolute lg:relative z-50 bg-white lg:bg-transparent inset-0 lg:static`}
          >
            <Card className="min-h-[70vh] max-h-[100vh] lg:h-[38rem] flex flex-col card-elegant shadow-elegant relative z-50 w-full">
              <div className="p-4 lg:p-6 border-b border-border/50 bg-gradient-to-r from-card/80 to-card/60 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-base lg:text-lg text-foreground">
                      Conversations
                    </h2>
                    <p className="text-muted-foreground mt-0 hidden sm:block">
                      {stats
                        ? `${stats.total} conversations`
                        : "Communicate with your contacts instantly"}
                    </p>
                  </div>
                  {unreadConversations && unreadConversations.length > 0 && (
                    <div className="bg-primary text-white text-xs rounded-full px-2 py-1 min-w-[20px] text-center">
                      {unreadConversations.length}
                    </div>
                  )}
                </div>
                <button
                  className="lg:hidden p-1 rounded-full hover:bg-muted"
                  onClick={toggleContactList}
                  aria-label="Close contacts"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>
              <div className="relative mb-0 sticky top-0 bg-white dark:bg-gray-900 z-10 p-4 pb-4">
                <Search className="absolute left-6 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Search contacts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-white dark:bg-gray-800 border-2 border-border/30 focus:border-primary/50 h-12 text-sm lg:text-base rounded-full shadow-sm transition-all duration-200 focus:shadow-md"
                />
              </div>
              <div
                className="p-2 lg:px-2"
                style={{ height: "calc(100vh - 120px)", overflowY: "auto" }}
              >
                {filteredContacts.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center p-2 lg:p-4">
                    <p className="text-xs lg:text-sm text-muted-foreground">
                      No contacts found.
                    </p>
                  </div>
                ) : (
                  <ScrollArea className="flex-1">
                    <div className="space-y-1 lg:space-y-1">
                      {filteredContacts.map((contact) => (
                        <div
                          key={contact.id}
                          onClick={() => {
                            setSelectedContact(contact);
                            // Reset pagination state for new conversation
                            setCurrentOffset(0);
                            setHasMoreMessages(true);
                            setIsLoadingMore(false);
                            // Fetch detailed conversation data with messages
                            dispatch(
                              fetchConversationById({
                                token,
                                id: contact.id,
                                offset: 0,
                                limit: 15,
                              })
                            );
                            // Mark as read when selected
                            dispatch(markConversationAsRead(contact.id));
                            if (window.innerWidth < 1024)
                              setIsContactListOpen(false);
                          }}
                          className={`p-4 rounded-xl cursor-pointer transition-all duration-200 hover:bg-accent/50 mb-2 mx-2 ${
                            selectedContact?.id === contact?.id
                              ? "bg-gradient-to-r from-primary/20 to-primary/10 border-2 border-primary/30 shadow-md"
                              : "border border-border/20 bg-white dark:bg-gray-800 hover:shadow-sm"
                          }`}
                        >
                          <div className="flex items-center space-x-2 lg:space-x-3">
                            <Avatar className="w-10 h-10 lg:w-10 lg:h-10 ring-2 ring-border/20">
                              <AvatarFallback className="bg-gradient-primary text-white font-semibold text-xs lg:text-base">
                                {contact.contact_details?.name
                                  ?.split(" ")
                                  ?.map((n) => n[0])
                                  ?.join("") || contact.phone_number?.slice(-2)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-0.5 lg:mb-1">
                                <h3 className="font-semibold text-sm lg:text-base text-foreground truncate">
                                  {contact.contact_details?.name ||
                                    contact.contact_name ||
                                    contact.phone_number}
                                </h3>
                                <div className="flex items-center space-x-1">
                                  {contact.is_unread && (
                                    <span className="bg-primary text-white text-xs rounded-full px-2 py-0.5 min-w-[20px] text-center">
                                      1
                                    </span>
                                  )}
                                  <span className="text-xs text-muted-foreground font-medium">
                                    {contact.last_message_at
                                      ? new Date(
                                          contact.last_message_at
                                        ).toLocaleTimeString([], {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })
                                      : new Date().toLocaleTimeString([], {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                  </span>
                                </div>
                              </div>
                              <p className="text-xs lg:text-sm text-muted-foreground truncate">
                                {contact.latest_message &&
                                contact.latest_message.length > 0
                                  ? contact.latest_message[0].content
                                  : contact.last_message_preview ||
                                    "No messages yet."}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </div>
            </Card>
          </div>

          {/* Chat Area */}
          <div className="flex-1 lg:basis-2/3 relative z-0">
            <Card className="min-h-[70vh] max-h-[100vh] lg:h-[38rem] flex flex-col card-elegant shadow-elegant relative z-0">
              {/* Chat Header - Only show when contact is selected */}
              {selectedContact && (
                <div className="p-4 lg:p-6 border-b border-border/50 bg-gradient-to-r from-card/80 to-card/60 backdrop-blur-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 lg:space-x-3">
                      <Avatar className="w-10 h-10 lg:w-12 lg:h-12 ring-2 ring-border/20">
                        <AvatarFallback className="bg-gradient-primary text-white font-semibold text-xs lg:text-base">
                          {(
                            selectedConversationDetails?.contact_details
                              ?.name || selectedContact?.contact_details?.name
                          )
                            ?.split(" ")
                            ?.map((n) => n[0])
                            ?.join("") ||
                            (
                              selectedConversationDetails?.phone_number ||
                              selectedContact?.phone_number
                            )?.slice(-2)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <h3 className="font-semibold text-sm lg:text-base text-foreground">
                          {selectedConversationDetails?.contact_details?.name ||
                            selectedContact?.contact_details?.name ||
                            selectedConversationDetails?.contact_name ||
                            selectedContact?.contact_name ||
                            selectedConversationDetails?.phone_number ||
                            selectedContact?.phone_number}
                        </h3>
                        <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                          <Phone className="w-3 h-3" />
                          <span>
                            {selectedConversationDetails?.phone_number ||
                              selectedContact?.phone_number}
                          </span>
                          {(selectedConversationDetails?.contact_details
                            ?.email ||
                            selectedContact?.contact_details?.email) && (
                            <>
                              <Mail className="w-3 h-3" />
                              <span>
                                {selectedConversationDetails?.contact_details
                                  ?.email ||
                                  selectedContact?.contact_details?.email}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2"></div>
                  </div>
                </div>
              )}
              {/* ======================== Messages ======================== */}
              {!selectedContact && conversations.length > 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 lg:p-12">
                  <div className="text-center max-w-md">
                    <div className="w-24 h-24 bg-gradient-to-br from-primary/10 to-primary/20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                      <Users className="w-12 h-12 text-primary" />
                    </div>
                    <h3 className="text-2xl font-bold text-foreground mb-3">
                      Welcome to Chat
                    </h3>
                    <p className="text-base text-muted-foreground leading-relaxed mb-6">
                      Select a conversation from the sidebar to start messaging.
                      Your conversations will appear here once you choose a
                      contact.
                    </p>
                    <div className="flex items-center justify-center space-x-2 text-sm text-muted-foreground">
                      <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                      <span>Ready to chat</span>
                    </div>
                  </div>
                </div>
              ) : !selectedContact ? (
                <div className="flex-1"></div>
              ) : messages.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 lg:p-12">
                  <div className="text-center max-w-sm">
                    <div className="w-20 h-20 bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/20 dark:to-green-800/20 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Send className="w-10 h-10 text-green-600 dark:text-green-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      Start the conversation
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Send your first message to begin chatting with{" "}
                      {selectedContact?.contact_details?.name ||
                        selectedContact?.contact_name ||
                        selectedContact?.phone_number}
                    </p>
                  </div>
                </div>
              ) : (
                <ScrollArea
                  ref={scrollAreaRef}
                  className="flex-1 overflow-y-auto p-2 lg:px-4 bg-gradient-to-b from-background/50 to-muted/20"
                  onScroll={SCROLL_FEATURES_ENABLED ? handleScroll : undefined}
                >
                  <div
                    className={`space-y-2 lg:space-y-4 transition-opacity duration-200 ${
                      SCROLL_FEATURES_ENABLED && isScrolling
                        ? "opacity-30"
                        : "opacity-100"
                    }`}
                  >
                    {/* Loading indicator for pagination */}
                    {isLoadingMore && (
                      <div className="flex justify-center py-4">
                        <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                          <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                          <span>Loading more messages...</span>
                        </div>
                      </div>
                    )}
                    {messages.map((message, index) => {
                      const showDate =
                        index === 0 ||
                        formatDate(
                          message.whatsapp_timestamp || message.created_at
                        ) !==
                          formatDate(
                            messages[index - 1]?.whatsapp_timestamp ||
                              messages[index - 1]?.created_at
                          );

                      return (
                        <div key={message.id}>
                          {showDate && (
                            <div className="flex justify-center my-4">
                              <Badge variant="secondary" className="text-xs">
                                {formatDate(
                                  message.whatsapp_timestamp ||
                                    message.created_at
                                )}
                              </Badge>
                            </div>
                          )}
                          <div
                            className={`flex ${
                              message.direction === "outbound"
                                ? "justify-end"
                                : "justify-start"
                            }`}
                          >
                            <div
                              className={`max-w-[75%] lg:max-w-md px-4 lg:px-5 py-3 lg:py-4 rounded-2xl shadow-sm transition-all duration-200 hover:shadow-md ${
                                message.direction === "outbound"
                                  ? "bg-gradient-to-r from-primary to-primary/90 text-white rounded-br-lg ml-auto"
                                  : "bg-white dark:bg-gray-800 border border-border/30 text-foreground rounded-bl-lg shadow-sm"
                              }`}
                            >
                              {message.media_url && (
                                <div className="mb-2">
                                  {message.type === "image" ? (
                                    <img
                                      src={
                                        message.media_display_url ||
                                        message.media_url
                                      }
                                      alt="Image"
                                      className="rounded-md max-h-48 object-cover w-full"
                                      onError={(e) => {
                                        e.target.src =
                                          message.media_download_url ||
                                          message.media_url;
                                      }}
                                    />
                                  ) : message.type === "video" ? (
                                    <div className="relative">
                                      <video
                                        src={
                                          message.media_display_url ||
                                          message.media_url
                                        }
                                        controls
                                        className="rounded-md max-h-48 w-full"
                                        poster={
                                          message.media_display?.thumbnail_url
                                        }
                                        onError={(e) => {
                                          e.target.src =
                                            message.media_download_url ||
                                            message.media_url;
                                        }}
                                      >
                                        Your browser does not support the video
                                        tag.
                                      </video>
                                      {message.content && (
                                        <p className="text-xs text-white/80 mt-1 bg-black/50 px-2 py-1 rounded">
                                          {message.content}
                                        </p>
                                      )}
                                    </div>
                                  ) : message.type === "document" ? (
                                    <div className="bg-gray-100 dark:bg-gray-800 rounded-md p-3 max-w-xs">
                                      <div className="flex items-center space-x-2">
                                        <div className="w-8 h-8 bg-red-500 rounded flex items-center justify-center">
                                          <span className="text-white text-xs font-bold">
                                            PDF
                                          </span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                          <p className="text-xs font-medium truncate">
                                            {message.media_display?.filename ||
                                              message.media_filename ||
                                              "Document"}
                                          </p>
                                          <p className="text-xs text-gray-500">
                                            {message.media_type
                                              ?.split("/")[1]
                                              ?.toUpperCase() || "FILE"}
                                          </p>
                                        </div>
                                        <a
                                          href={
                                            message.media_download_url ||
                                            message.media_url
                                          }
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-blue-500 hover:text-blue-700 text-xs"
                                        >
                                          Download
                                        </a>
                                      </div>
                                      {message.content && (
                                        <p className="text-xs text-gray-600 mt-1">
                                          {message.content}
                                        </p>
                                      )}
                                    </div>
                                  ) : message.type === "audio" ? (
                                    <div className="bg-gray-100 dark:bg-gray-800 rounded-md p-3">
                                      <audio
                                        src={
                                          message.media_display_url ||
                                          message.media_url
                                        }
                                        controls
                                        className="w-full"
                                        onError={(e) => {
                                          e.target.src =
                                            message.media_download_url ||
                                            message.media_url;
                                        }}
                                      >
                                        Your browser does not support the audio
                                        element.
                                      </audio>
                                      {message.content && (
                                        <p className="text-xs text-gray-600 mt-1">
                                          {message.content}
                                        </p>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="bg-gray-100 dark:bg-gray-800 rounded-md p-3">
                                      <p className="text-xs text-gray-600">
                                        Media file:{" "}
                                        {message.media_filename || "Unknown"}
                                      </p>
                                      <a
                                        href={
                                          message.media_download_url ||
                                          message.media_url
                                        }
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-500 hover:text-blue-700 text-xs"
                                      >
                                        Download
                                      </a>
                                    </div>
                                  )}
                                </div>
                              )}
                              {message.content && !message.media_url && (
                                <p className="text-xs lg:text-sm leading-relaxed break-words">
                                  {message.content}
                                </p>
                              )}
                              <div
                                className={`flex items-center justify-end mt-1 lg:mt-2 space-x-1 ${
                                  message.direction === "outbound"
                                    ? "text-white/70"
                                    : "text-muted-foreground"
                                }`}
                              >
                                <span className="text-xs font-medium">
                                  {formatTime(
                                    message.whatsapp_timestamp ||
                                      message.created_at
                                  )}
                                </span>
                                {message.direction === "outbound" &&
                                  message.status && (
                                    <div className="text-xs ml-1">
                                      {getStatusIcon(message.status)}
                                    </div>
                                  )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                </ScrollArea>
              )}

              {/* Input */}
              {selectedContact && (
                <div className="p-4 lg:p-6 border-t border-border/50 bg-gradient-to-r from-card/80 to-card/60 backdrop-blur-sm">
                  {selectedImage && (
                    <div className="relative w-fit">
                      <img
                        src={selectedImage}
                        alt="Preview"
                        className="w-20 h-20 object-cover rounded-lg border border-border/50"
                      />
                      <button
                        onClick={() => setSelectedImage(null)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <label
                        htmlFor="imageUpload"
                        className="flex items-center justify-center w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-muted/50 hover:bg-muted cursor-pointer transition-all duration-200 hover:scale-105"
                      >
                        <Image className="w-5 h-5 text-muted-foreground" />
                      </label>
                      <input
                        type="file"
                        id="imageUpload"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setSelectedImage(file);
                        }}
                      />
                    </div>
                    <Input
                      placeholder="Type a message..."
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyPress={handleKeyPress}
                      className="flex-1 bg-white dark:bg-gray-800 border-2 border-border/30 focus:border-primary/50 h-12 lg:h-14 text-sm lg:text-base rounded-full px-6 shadow-sm transition-all duration-200 focus:shadow-md"
                    />
                    <Button
                      onClick={handleSendMessage}
                      disabled={!newMessage.trim() && !selectedImage}
                      size="sm"
                      className="bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary shadow-lg hover:shadow-xl h-12 lg:h-14 w-12 lg:w-14 rounded-full transition-all duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Send className="w-5 h-5" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

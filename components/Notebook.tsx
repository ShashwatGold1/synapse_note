"use client";

import { useEditor, EditorContent } from '@tiptap/react';
import { useState, useEffect } from 'react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import clsx from 'clsx';

export default function Notebook({ className, roomId }: { className?: string, roomId?: string }) {
  const [initialContent, setInitialContent] = useState<string>('');

  // Load content from localStorage on mount
  useEffect(() => {
    const key = `synapse-notebook-${roomId || 'demo'}`;
    const saved = localStorage.getItem(key);

    if (saved) {
      if (saved.includes("Experiment 001: Synapse Core")) {
        setInitialContent('<p></p>');
        localStorage.setItem(key, '<p></p>');
      } else {
        setInitialContent(saved);
      }
    } else {
      setInitialContent('<p></p>');
    }
  }, [roomId]);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Write your research notes here...',
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        // Removed all classes as requested (tiptap proseMirror p-6 focus:outline-none h-full)
        // Leaving empty string or minimal ensuring functionality if needed
        class: '',
      },
    },
    immediatelyRender: false,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      const key = `synapse-notebook-${roomId || 'demo'}`;
      localStorage.setItem(key, html);
    },
  });

  // Listen for flush event to force save before upload
  useEffect(() => {
    const handleFlush = () => {
      if (editor) {
        const html = editor.getHTML();
        const key = `synapse-notebook-${roomId || 'demo'}`;
        localStorage.setItem(key, html);
      }
    };

    window.addEventListener('synapse:flush', handleFlush);
    return () => window.removeEventListener('synapse:flush', handleFlush);
  }, [editor, roomId]);

  // Update editor content when initialContent changes (only on load)
  useEffect(() => {
    if (editor && initialContent && editor.getHTML() === '<p></p>') {
      editor.commands.setContent(initialContent);
    }
  }, [editor, initialContent]);

  return (
    <div className={clsx("flex flex-col h-full bg-card border-r border-border overflow-y-auto", className)}>
      <EditorContent editor={editor} />
    </div>
  );
}

import React, { useState } from 'react';
import { GeneratedImage } from '../types';
import { Download, Maximize2, X } from 'lucide-react';

interface ImageGalleryProps {
  images: GeneratedImage[];
  onSelect: (image: GeneratedImage) => void;
}

const ImageGallery: React.FC<ImageGalleryProps> = ({ images, onSelect }) => {
  const [fullscreenImage, setFullscreenImage] = useState<GeneratedImage | null>(null);

  if (images.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-gray-500">
        <div className="w-16 h-16 border-2 border-gray-700 border-dashed rounded-xl mb-4 flex items-center justify-center">
            <Maximize2 className="opacity-50" />
        </div>
        <p>No images generated yet.</p>
        <p className="text-sm opacity-50">Enter a prompt and hit Generate to start.</p>
      </div>
    );
  }

  const handleDownload = (img: GeneratedImage, e: React.MouseEvent) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = img.data_url;
    link.download = `cmage-${img.seed}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 auto-rows-min">
        {images.map((img) => (
          <div 
            key={img.index} 
            className="group relative rounded-xl overflow-hidden bg-gray-800 border border-gray-700 shadow-xl transition-transform hover:scale-[1.01] cursor-pointer"
            onClick={() => setFullscreenImage(img)}
          >
            <img 
              src={img.data_url} 
              alt={`Generated result ${img.index}`} 
              className="w-full h-auto object-contain"
              loading="lazy"
            />
            
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-4">
               <span className="text-xs font-mono text-gray-300">Seed: {img.seed}</span>
               <button 
                onClick={(e) => handleDownload(img, e)}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white backdrop-blur-sm transition-colors"
               >
                 <Download size={18} />
               </button>
            </div>
            
            <div className="absolute top-2 left-2 px-2 py-1 bg-black/60 backdrop-blur-md rounded text-xs font-bold text-white">
                #{img.index}
            </div>
          </div>
        ))}
      </div>

      {/* Fullscreen Modal */}
      {fullscreenImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm p-4" onClick={() => setFullscreenImage(null)}>
            <button 
                className="absolute top-4 right-4 p-2 text-gray-400 hover:text-white"
                onClick={() => setFullscreenImage(null)}
            >
                <X size={32} />
            </button>
            <img 
                src={fullscreenImage.data_url} 
                className="max-w-full max-h-full rounded shadow-2xl" 
                onClick={(e) => e.stopPropagation()}
            />
             <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-4" onClick={(e) => e.stopPropagation()}>
                <button 
                    onClick={(e) => handleDownload(fullscreenImage, e)}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-full text-white font-semibold shadow-lg shadow-indigo-900/50 transition-all"
                >
                    <Download size={20} /> Download High Res
                </button>
            </div>
        </div>
      )}
    </>
  );
};

export default ImageGallery;

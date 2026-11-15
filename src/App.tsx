import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { Navbar } from '@/components/Navbar';
import Index from './pages/Index';
import ColorTools from './pages/ColorTools';
import ContrastChecker from './pages/ContrastChecker';
import FileConverter from './pages/FileConverter';
import NotFound from './pages/NotFound';

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" />;
}

const App = () => (
  <ThemeProvider>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/colors" element={<ColorTools />} />
            <Route path="/contrast" element={<ContrastChecker />} />
            <Route path="/file-converter" element={<FileConverter />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
    <ThemedToaster />
  </ThemeProvider>
);

export default App;

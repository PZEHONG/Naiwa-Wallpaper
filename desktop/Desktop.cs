using System;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// Explorer keeps icons in SHELLDLL_DefView. On a classic desktop, a separate
// WorkerW behind it holds the wallpaper. Newer desktops host both in Progman.
internal static class Desktop {
    delegate bool EnumProc(IntPtr window, IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc proc, IntPtr arg);
    [DllImport("user32.dll")] static extern IntPtr FindWindow(string name, string title);
    [DllImport("user32.dll")] static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string name, string title);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr window, int msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll",SetLastError=true)] static extern IntPtr SetParent(IntPtr window, IntPtr parent);
    [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr window);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr window, int index);
    [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr window, int index, int value);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, int flags);
    [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr window, ref Point pt);
    [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr window, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] internal static extern bool RegisterHotKey(IntPtr window, int id, uint mods, Keys key);
    [DllImport("user32.dll")] internal static extern bool UnregisterHotKey(IntPtr window, int id);
    [DllImport("user32.dll")] internal static extern bool IsWindow(IntPtr window);
    [DllImport("user32.dll")] internal static extern bool SetProcessDpiAwarenessContext(IntPtr mode);

    public static IntPtr Attach(IntPtr window) {
        IntPtr zero=IntPtr.Zero, prog=FindWindow("Progman",null), ignored;
        if(prog==zero)return zero;
        SendMessageTimeout(prog,0x052C,new IntPtr(13),new IntPtr(0),2,1000,out ignored);
        SendMessageTimeout(prog,0x052C,new IntPtr(13),new IntPtr(1),2,1000,out ignored);
        IntPtr icons=FindWindowEx(prog,zero,"SHELLDLL_DefView",null);
        bool raised=icons!=zero && FindWindowEx(prog,zero,"WorkerW",null)!=zero;
        IntPtr parent=raised?prog:zero;
        if(!raised){
            EnumWindows(delegate(IntPtr top,IntPtr unused){
                if(FindWindowEx(top,zero,"SHELLDLL_DefView",null)!=zero)
                    parent=FindWindowEx(zero,top,"WorkerW",null);
                return parent==zero;
            },zero);
        }
        if(parent==zero)return zero;
        int style=GetWindowLong(window,-16);
        SetWindowLong(window,-16,(style & ~unchecked((int)0x80000000))|0x40000000);
        SetParent(window,parent);
        if(GetParent(window)!=parent){
            SetWindowLong(window,-16,style);
            return zero;
        }
        if(raised){
            SetWindowLong(window,-20,GetWindowLong(window,-20)|0x80000);
            SetLayeredWindowAttributes(window,0,255,2);
        }
        Rectangle screen=Screen.PrimaryScreen.Bounds;
        Point pt=screen.Location;
        ScreenToClient(parent,ref pt);
        if(!SetWindowPos(window,raised?icons:zero,pt.X,pt.Y,screen.Width,screen.Height,0x30)){
            SetParent(window,zero);
            SetWindowLong(window,-16,style);
            return zero;
        }
        return parent;
    }
}
